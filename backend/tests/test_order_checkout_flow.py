import json
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

from backend.app.models.cart_model import CartStatus
from backend.app.repositories import json_list_store
from backend.app.repositories.cart_repository import CartRepository
from backend.app.repositories.order_repository import OrderRepository
from backend.app.repositories.restaurant_repository import RestaurantRepository
from backend.app.services.accounts.password_hashing import hash_password
from backend.tests.auth.auth_helpers import TEST_PASSWORD
from main import app


@pytest.fixture(scope="module")
def account_password_hash():
    return hash_password(TEST_PASSWORD)


@pytest.fixture
def order_flow(tmp_path, monkeypatch, write_json, account_password_hash):
    accounts = [
        {
            "id": account_id,
            "full_name": name,
            "email": email,
            "phone": "250-555-0100",
            "role": role,
            "is_active": True,
            "password_hash": account_password_hash,
        }
        for account_id, name, email, role in (
            ("alice001", "Alice Customer", "alice@example.com", "customer"),
            ("bob__001", "Bob Customer", "bob@example.com", "customer"),
            ("owner001", "Restaurant Owner", "owner@example.com", "restaurant_owner"),
        )
    ]
    restaurants = [
        {
            "id": "rest_001",
            "name": "Burger Shop",
            "address": "10 Main Street",
            "cuisine": "Burgers",
            "rating": 4.0,
            "is_active": True,
        },
    ]
    menus = [
        {
            "restaurant_id": "rest_001",
            "currency": "CAD",
            "items": [
                {"id": "item_001", "name": "Burger", "description": "", "price": "13.75", "is_available": True},
            ],
        },
    ]
    carts_path = tmp_path / "carts.json"
    orders_path = tmp_path / "orders.json"
    monkeypatch.setenv("ACCOUNTS_PATH", str(write_json("accounts.json", accounts)))
    monkeypatch.setenv("SESSIONS_PATH", str(tmp_path / "sessions.json"))
    monkeypatch.setenv("RESTAURANT_TRIAL_PATH", str(write_json("restaurants.json", restaurants)))
    monkeypatch.setenv("MENUS_PATH", str(write_json("menus.json", menus)))
    monkeypatch.setenv("CARTS_PATH", str(carts_path))
    monkeypatch.setenv("ORDERS_PATH", str(orders_path))

    with TestClient(app, raise_server_exceptions=False) as client:
        yield client, CartRepository(carts_path), OrderRepository(orders_path)


def sign_in(client, email="alice@example.com"):
    response = client.post("/auth/sign-in", json={"email": email, "password": TEST_PASSWORD})
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def fill_cart(client, headers):
    response = client.post(
        "/cart/items?restaurant_id=rest_001",
        headers=headers,
        json={"menu_item_id": "item_001", "quantity": 2},
    )
    assert response.status_code == 200
    return response.json()["id"]


def test_signed_in_customer_can_check_out_and_retrieve_order_at_updated_price(order_flow, tmp_path):
    client, carts, orders = order_flow
    headers = sign_in(client)
    cart_id = fill_cart(client, headers)
    menu_path = tmp_path / "menus.json"
    menus = json.loads(menu_path.read_text(encoding="utf-8"))
    menus[0]["items"][0]["price"] = "15.29"
    menu_path.write_text(json.dumps(menus), encoding="utf-8")

    response = client.post("/checkout", headers=headers, json={"cart_id": cart_id})

    assert response.status_code == 201
    order = response.json()
    assert order["customer_id"] == "alice001"
    assert order["items"] == [
        {"item_id": "item_001", "name": "Burger", "quantity": 2, "unit_price": "15.29", "line_total": "30.58"},
    ]
    assert order["total"] == "30.58"
    assert carts.get_by_id(cart_id).status == CartStatus.CHECKED_OUT
    assert orders.get_by_id(order["order_id"]).model_dump(mode="json") == order
    assert client.get(f"/orders/{order['order_id']}", headers=headers).json() == order
    assert client.get("/customers/alice001/orders", headers=headers).json() == [order]
    assert client.get("/cart", headers=headers).status_code == 404  # checkout closed the only cart

    assert client.post("/auth/sign-out", headers=headers).status_code == 204
    assert client.get(f"/orders/{order['order_id']}", headers=headers).status_code == 401


def test_verified_identity_controls_cart_checkout_and_order_access(order_flow):
    client, _, _ = order_flow
    alice = sign_in(client)
    bob = sign_in(client, "bob@example.com")
    owner = sign_in(client, "owner@example.com")
    cart_id = fill_cart(client, alice)

    assert client.post("/checkout", headers=bob, json={"cart_id": cart_id}).status_code == 404
    assert client.post("/checkout", headers=owner, json={"cart_id": cart_id}).status_code == 403
    assert client.get("/cart", headers=owner).status_code == 403

    created = client.post("/checkout", headers=alice, json={"cart_id": cart_id})
    assert created.status_code == 201
    order_path = f"/orders/{created.json()['order_id']}"
    assert client.get(order_path, headers=bob).status_code == 404
    assert client.get(order_path, headers=owner).status_code == 403
    assert client.get("/customers/alice001/orders", headers=bob).status_code == 403


def test_checkout_rejects_an_empty_cart_without_writing_an_order(order_flow):
    client, carts, orders = order_flow
    headers = sign_in(client)
    cart_id = fill_cart(client, headers)
    assert client.delete("/cart", headers=headers).status_code == 200
    original_cart = carts.get_by_id(cart_id)

    response = client.post("/checkout", headers=headers, json={"cart_id": cart_id})

    assert response.status_code == 409
    assert carts.get_by_id(cart_id) == original_cart
    assert orders.get_all() == []


def test_checkout_rejects_an_invalid_stored_quantity(order_flow, write_json):
    client, carts, orders = order_flow
    headers = sign_in(client)
    cart_id = fill_cart(client, headers)
    cart_record = carts.get_by_id(cart_id).model_dump(mode="json")
    cart_record["items"][0]["quantity"] = 0
    cart_path = write_json("carts.json", [cart_record])
    original_contents = cart_path.read_bytes()

    response = client.post("/checkout", headers=headers, json={"cart_id": cart_id})

    assert response.status_code == 503
    assert cart_path.read_bytes() == original_contents
    assert orders.get_all() == []


def test_checkout_rejects_a_deactivated_customer(order_flow):
    client, carts, orders = order_flow
    headers = sign_in(client)
    cart_id = fill_cart(client, headers)
    original_cart = carts.get_by_id(cart_id)
    assert client.post("/customers/me/deactivate", headers=headers).status_code == 204

    response = client.post("/checkout", headers=headers, json={"cart_id": cart_id})

    assert response.status_code == 401
    assert carts.get_by_id(cart_id) == original_cart
    assert orders.get_all() == []


def test_checkout_rejects_a_restaurant_deactivated_after_cart_creation(order_flow, tmp_path, write_json):
    client, carts, orders = order_flow
    headers = sign_in(client)
    cart_id = fill_cart(client, headers)
    original_cart = carts.get_by_id(cart_id)
    restaurant_store = RestaurantRepository(tmp_path / "restaurants.json")
    restaurants = restaurant_store.get_all()
    restaurants[0]["is_active"] = False
    write_json("restaurants.json", restaurants)

    response = client.post("/checkout", headers=headers, json={"cart_id": cart_id})

    assert response.status_code == 409
    assert carts.get_by_id(cart_id) == original_cart
    assert orders.get_all() == []


def test_checkout_persistence_failure_leaves_cart_active(order_flow, monkeypatch):
    client, carts, orders = order_flow
    bob = sign_in(client, "bob@example.com")
    bob_cart_id = fill_cart(client, bob)
    assert client.post("/checkout", headers=bob, json={"cart_id": bob_cart_id}).status_code == 201
    existing_orders = orders.get_all()
    original_order_file = orders.data_path.read_bytes()
    headers = sign_in(client)
    cart_id = fill_cart(client, headers)
    original_cart = carts.get_by_id(cart_id)

    replace_file = json_list_store.os.replace

    def fail_order_replacement(source, destination):
        if destination == orders.data_path.resolve():
            raise OSError("Order storage is unavailable")
        return replace_file(source, destination)

    with monkeypatch.context() as storage_failure:
        storage_failure.setattr(json_list_store.os, "replace", fail_order_replacement)
        response = client.post("/checkout", headers=headers, json={"cart_id": cart_id})

    assert response.status_code == 503
    assert carts.get_by_id(cart_id) == original_cart
    assert orders.data_path.read_bytes() == original_order_file
    assert orders.get_all() == existing_orders
    assert client.get("/customers/alice001/orders", headers=headers).json() == []
    assert list(orders.data_path.parent.glob("*.tmp")) == []
    assert client.post("/checkout", headers=headers, json={"cart_id": cart_id}).status_code == 201
    assert len(orders.get_all()) == 2


def test_concurrent_checkout_requests_reuse_the_saved_order(order_flow):
    client, carts, orders = order_flow
    headers = sign_in(client)
    cart_id = fill_cart(client, headers)

    def checkout():
        return client.post("/checkout", headers=headers, json={"cart_id": cart_id})

    with ThreadPoolExecutor(max_workers=2) as executor:
        first = executor.submit(checkout)
        second = executor.submit(checkout)
        responses = [first.result(), second.result()]

    assert [response.status_code for response in responses] == [201, 201]
    assert responses[0].json() == responses[1].json()
    assert len(orders.get_all()) == 1
    assert carts.get_by_id(cart_id).status == CartStatus.CHECKED_OUT


def test_checkout_menu_read_error_leaves_cart_active(order_flow, tmp_path):
    client, carts, orders = order_flow
    headers = sign_in(client)
    cart_id = fill_cart(client, headers)
    (tmp_path / "menus.json").write_text("{", encoding="utf-8")

    response = client.post("/checkout", headers=headers, json={"cart_id": cart_id})

    assert response.status_code == 409
    assert response.json() == {"detail": "Restaurant menu is invalid"}
    assert carts.get_by_id(cart_id).status == CartStatus.ACTIVE
    assert orders.get_all() == []


@pytest.mark.parametrize("item_update", [{"is_available": False}, {"price": "1000000.00"}])
def test_checkout_rejects_item_that_became_unpurchasable(order_flow, tmp_path, item_update):
    client, carts, orders = order_flow
    headers = sign_in(client)
    cart_id = fill_cart(client, headers)
    original_cart = carts.get_by_id(cart_id)
    menu_path = tmp_path / "menus.json"
    menus = json.loads(menu_path.read_text(encoding="utf-8"))
    menus[0]["items"][0].update(item_update)
    menu_path.write_text(json.dumps(menus), encoding="utf-8")

    response = client.post("/checkout", headers=headers, json={"cart_id": cart_id})

    assert response.status_code == 409
    assert carts.get_by_id(cart_id) == original_cart
    assert orders.get_all() == []


def test_order_keeps_purchase_details_after_sources_change(order_flow, tmp_path, monkeypatch, write_json):
    client, _, _ = order_flow
    headers = sign_in(client)
    cart_id = fill_cart(client, headers)
    address_response = client.post(
        "/customers/me/addresses", headers=headers, json={"label": "Home", "address": "100 First Street"}
    )
    assert address_response.status_code == 201
    address = address_response.json()
    get_restaurant = RestaurantRepository.get_by_id
    restaurant_reads = []

    def track_restaurant_read(repository, restaurant_id):
        restaurant_reads.append(restaurant_id)
        return get_restaurant(repository, restaurant_id)

    with monkeypatch.context() as checkout_dependencies:
        checkout_dependencies.setattr(RestaurantRepository, "get_by_id", track_restaurant_read)
        checkout = client.post("/checkout", headers=headers, json={"cart_id": cart_id, "delivery_address_id": address["id"]})

    assert checkout.status_code == 201
    assert restaurant_reads == ["rest_001"]
    order = checkout.json()
    assert order["restaurant_snapshot"] == {"name": "Burger Shop", "address": "10 Main Street"}
    assert order["delivery_address"] == address
    assert order["currency"] == "CAD"

    assert (
        client.patch(
            f"/customers/me/addresses/{address['id']}", headers=headers, json={"address": "200 Second Street"}
        ).status_code
        == 200
    )
    menus = json.loads((tmp_path / "menus.json").read_text(encoding="utf-8"))
    menus[0]["items"][0].update(name="New Burger", price="20.00")
    write_json("menus.json", menus)
    restaurant_store = RestaurantRepository(tmp_path / "restaurants.json")
    restaurants = restaurant_store.get_all()
    restaurants[0].update(name="New Burger Shop", is_active=False)
    write_json("restaurants.json", restaurants)

    assert client.get(f"/orders/{order['order_id']}", headers=headers).json() == order
    assert client.get("/customers/alice001/orders", headers=headers).json() == [order]


def test_checkout_cannot_snapshot_another_customers_address(order_flow):
    client, carts, orders = order_flow
    alice = sign_in(client)
    bob = sign_in(client, "bob@example.com")
    address_response = client.post(
        "/customers/me/addresses", headers=bob, json={"label": "Home", "address": "100 First Street"}
    )
    assert address_response.status_code == 201
    cart_id = fill_cart(client, alice)
    original_cart = carts.get_by_id(cart_id)

    response = client.post(
        "/checkout", headers=alice, json={"cart_id": cart_id, "delivery_address_id": address_response.json()["id"]}
    )

    assert response.status_code == 409
    assert carts.get_by_id(cart_id) == original_cart
    assert orders.get_all() == []


def test_retry_finalizes_cart_and_returns_the_order_saved_before_failure(order_flow, monkeypatch):
    client, carts, orders = order_flow
    headers = sign_in(client)
    cart_id = fill_cart(client, headers)
    original_cart = carts.get_by_id(cart_id)
    address = client.post("/customers/me/addresses", headers=headers, json={"label": "Home", "address": "100 First Street"})
    assert address.status_code == 201
    checkout_body = {"cart_id": cart_id, "delivery_address_id": address.json()["id"]}

    def fail_update(_repository, _cart):
        raise OSError("Cart storage is unavailable")

    with monkeypatch.context() as storage_failure:
        storage_failure.setattr(CartRepository, "update", fail_update)
        assert client.post("/checkout", headers=headers, json=checkout_body).status_code == 503

    (saved_order,) = orders.get_all()
    assert carts.get_by_id(cart_id) == original_cart
    different_address = client.post("/checkout", headers=headers, json={"cart_id": cart_id})
    assert different_address.status_code == 409
    assert carts.get_by_id(cart_id) == original_cart
    assert orders.get_all() == [saved_order]

    retry = client.post("/checkout", headers=headers, json=checkout_body)
    assert retry.status_code == 201
    assert retry.json() == saved_order.model_dump(mode="json")
    assert orders.get_all() == [saved_order]
    assert carts.get_by_id(cart_id).status == CartStatus.CHECKED_OUT
