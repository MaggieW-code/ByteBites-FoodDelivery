"""End-to-end: register → cart → checkout → kitchen → delivery → delivered, through the real API
with real sign-in. Every data file lives in tmp_path, so committed JSON is never touched."""

import pytest
from fastapi.testclient import TestClient

from backend.app.services.accounts.password_hashing import hash_password
from backend.tests.auth.auth_helpers import TEST_PASSWORD
from main import app


@pytest.fixture(scope="module")
def password_hash():
    return hash_password(TEST_PASSWORD)


@pytest.fixture
def api(tmp_path, monkeypatch, write_json, password_hash):
    staff = [
        ("owner001", "Restaurant Owner", "owner@example.com", "restaurant_owner"),
        ("admin001", "Delivery Admin", "admin@example.com", "admin"),
        ("carol001", "Carol Customer", "carol@example.com", "customer"),
    ]
    accounts = [
        {
            "id": account_id,
            "full_name": name,
            "email": email,
            "phone": "250-555-0100",
            "role": role,
            "is_active": True,
            "password_hash": password_hash,
            **({"owned_restaurant_ids": ["rest_001"]} if role == "restaurant_owner" else {}),
        }
        for account_id, name, email, role in staff
    ]
    menus = [
        {
            "restaurant_id": "rest_001",
            "currency": "CAD",
            "items": [{"id": "item_001", "name": "Burger", "description": "", "price": "12.50", "is_available": True}],
        }
    ]
    restaurants = [
        {
            "id": "rest_001",
            "name": "Burger Shop",
            "cuisine": "Burgers",
            "rating": 4.0,
            "address": "10 Main Street",
            "is_active": True,
        }
    ]
    monkeypatch.setenv("ACCOUNTS_PATH", str(write_json("accounts.json", accounts)))
    monkeypatch.setenv("SESSIONS_PATH", str(tmp_path / "sessions.json"))
    monkeypatch.setenv("RESTAURANT_TRIAL_PATH", str(write_json("restaurants.json", restaurants)))
    monkeypatch.setenv("MENUS_PATH", str(write_json("menus.json", menus)))
    monkeypatch.setenv("CARTS_PATH", str(tmp_path / "carts.json"))
    monkeypatch.setenv("ORDERS_PATH", str(tmp_path / "orders.json"))
    monkeypatch.setenv("DELIVERIES_PATH", str(tmp_path / "deliveries.json"))
    with TestClient(app, raise_server_exceptions=False) as client:
        yield client


def sign_in(client, email):
    response = client.post("/auth/sign-in", json={"email": email, "password": TEST_PASSWORD})
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def place_order(client, customer):
    added = client.post(
        "/cart/items?restaurant_id=rest_001", headers=customer, json={"menu_item_id": "item_001", "quantity": 2}
    )
    assert added.status_code == 200
    checkout = client.post("/checkout", headers=customer, json={"cart_id": added.json()["id"]})
    assert checkout.status_code == 201, checkout.json()
    return checkout.json()["order_id"]


def move_to_ready(client, owner, order_id):
    for status in ("preparing", "ready"):
        response = client.patch(f"/orders/{order_id}/status", headers=owner, json={"status": status})
        assert response.status_code == 200, response.json()


def test_end_to_end_register_to_delivered(api):
    registered = api.post(
        "/customers",
        json={"full_name": "Dana Customer", "email": "dana@example.com", "phone": "250-555-0199", "password": TEST_PASSWORD},
    )
    assert registered.status_code == 201
    customer = sign_in(api, "dana@example.com")
    owner = sign_in(api, "owner@example.com")
    admin = sign_in(api, "admin@example.com")

    order_id = place_order(api, customer)
    assert api.get(f"/orders/{order_id}", headers=customer).json()["status"] == "placed"

    move_to_ready(api, owner, order_id)
    delivery = api.post("/deliveries", headers=admin, json={"order_id": order_id})
    assert delivery.status_code == 201
    delivery_id = delivery.json()["delivery_id"]
    assert api.patch(f"/deliveries/{delivery_id}/driver", headers=admin, json={"driver_id": "driver_7"}).status_code == 200
    assert api.post(f"/deliveries/{delivery_id}/start", headers=admin).json()["status"] == "out_for_delivery"
    assert api.get(f"/orders/{order_id}", headers=customer).json()["status"] == "out_for_delivery"

    completed = api.post(f"/deliveries/{delivery_id}/complete", headers=admin)

    assert completed.status_code == 200
    assert completed.json()["status"] == "delivered"
    assert api.get(f"/orders/{order_id}", headers=customer).json()["status"] == "delivered"
    history = api.get(f"/customers/{registered.json()['id']}/orders", headers=customer).json()
    assert [order["status"] for order in history] == ["delivered"]


def test_delivery_rules_return_409_over_http(api):
    customer = sign_in(api, "carol@example.com")
    owner = sign_in(api, "owner@example.com")
    admin = sign_in(api, "admin@example.com")
    order_id = place_order(api, customer)

    assert api.post("/deliveries", headers=admin, json={"order_id": order_id}).status_code == 409  # not ready
    move_to_ready(api, owner, order_id)
    delivery_id = api.post("/deliveries", headers=admin, json={"order_id": order_id}).json()["delivery_id"]
    assert api.post("/deliveries", headers=admin, json={"order_id": order_id}).status_code == 409  # duplicate
    assert api.post(f"/deliveries/{delivery_id}/start", headers=admin).status_code == 409  # no driver
    assert api.post(f"/deliveries/{delivery_id}/complete", headers=admin).status_code == 409  # not out yet
    assert api.get(f"/orders/{order_id}", headers=customer).json()["status"] == "ready"


def test_invalid_status_changes_are_rejected(api):
    customer = sign_in(api, "carol@example.com")
    owner = sign_in(api, "owner@example.com")
    order_id = place_order(api, customer)

    skip_ahead = api.patch(f"/orders/{order_id}/status", headers=owner, json={"status": "ready"})
    delivery_step = api.patch(f"/orders/{order_id}/status", headers=owner, json={"status": "delivered"})

    assert skip_ahead.status_code == 409  # placed → ready skips preparing
    assert delivery_step.status_code == 422  # delivery steps can't be set on this endpoint
    assert api.get(f"/orders/{order_id}", headers=customer).json()["status"] == "placed"


def test_customer_cancels_while_placed_but_not_after(api):
    customer = sign_in(api, "carol@example.com")
    owner = sign_in(api, "owner@example.com")
    first = place_order(api, customer)
    second = place_order(api, customer)

    assert api.post(f"/orders/{first}/cancel", headers=customer).json()["status"] == "cancelled"
    api.patch(f"/orders/{second}/status", headers=owner, json={"status": "preparing"})
    assert api.post(f"/orders/{second}/cancel", headers=customer).status_code == 409
    assert api.post(f"/orders/{second}/cancel", headers=owner).json()["status"] == "cancelled"


@pytest.mark.parametrize(
    ("method", "path", "body"),
    [
        ("patch", "/orders/order_x/status", {"status": "preparing"}),
        ("post", "/orders/order_x/cancel", None),
        ("post", "/deliveries", {"order_id": "order_x"}),
        ("get", "/deliveries/deliv_x", None),
        ("post", "/deliveries/deliv_x/complete", None),
    ],
)
def test_new_endpoints_require_sign_in(api, method, path, body):
    response = getattr(api, method)(path, **({"json": body} if body else {}))

    assert response.status_code == 401


def test_roles_are_enforced(api):
    customer = sign_in(api, "carol@example.com")
    owner = sign_in(api, "owner@example.com")
    order_id = place_order(api, customer)

    assert api.patch(f"/orders/{order_id}/status", headers=customer, json={"status": "preparing"}).status_code == 403
    assert api.post("/deliveries", headers=customer, json={"order_id": order_id}).status_code == 403
    assert api.post("/deliveries", headers=owner, json={"order_id": order_id}).status_code == 403
