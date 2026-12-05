"""End-to-end: register → browse → checkout → kitchen → delivery → reporting, through the real API
with real sign-in. Every data file lives in tmp_path, so committed JSON is never touched."""

import pytest

from backend.app.services.accounts.password_hashing import hash_password
from backend.tests.auth.auth_helpers import TEST_PASSWORD


@pytest.fixture(scope="module")
def password_hash():
    return hash_password(TEST_PASSWORD)


@pytest.fixture
def menu_records():
    return [
        {
            "restaurant_id": "rest_001",
            "currency": "CAD",
            "items": [
                {
                    "id": "item_001",
                    "name": "Burger",
                    "category": "Mains",
                    "description": "",
                    "price": "12.50",
                    "is_available": True,
                }
            ],
        }
    ]


@pytest.fixture
def api(client, tmp_path, monkeypatch, write_json, password_hash, restaurants_file, menus_file):
    staff = [
        ("owner001", "Restaurant Owner", "owner@example.com", "restaurant_owner"),
        ("owner002", "Other Restaurant Owner", "other-owner@example.com", "restaurant_owner"),
        ("admin001", "Demo Admin", "admin@example.com", "admin"),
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
            **(
                {"owned_restaurant_ids": ["rest_001" if account_id == "owner001" else "rest_002"]}
                if role == "restaurant_owner"
                else {}
            ),
        }
        for account_id, name, email, role in staff
    ]
    monkeypatch.setenv("ACCOUNTS_PATH", str(write_json("accounts.json", accounts)))
    monkeypatch.setenv("SESSIONS_PATH", str(tmp_path / "sessions.json"))
    monkeypatch.setenv("RESTAURANT_TRIAL_PATH", str(restaurants_file))
    monkeypatch.setenv("MENUS_PATH", str(menus_file))
    monkeypatch.setenv("CARTS_PATH", str(tmp_path / "carts.json"))
    monkeypatch.setenv("ORDERS_PATH", str(tmp_path / "orders.json"))
    monkeypatch.setenv("DELIVERIES_PATH", str(tmp_path / "deliveries.json"))
    return client


def sign_in(client, email):
    response = client.post("/auth/sign-in", json={"email": email, "password": TEST_PASSWORD})
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def place_order(client, customer, menu_item_id="item_001", restaurant_id="rest_001"):
    added = client.post(
        f"/cart/items?restaurant_id={restaurant_id}", headers=customer, json={"menu_item_id": menu_item_id, "quantity": 2}
    )
    assert added.status_code == 200
    checkout = client.post("/checkout", headers=customer, json={"cart_id": added.json()["id"]})
    assert checkout.status_code == 201, checkout.json()
    return checkout.json()["order_id"]


def move_to_ready(client, owner, order_id):
    for status in ("preparing", "ready"):
        response = client.patch(f"/orders/{order_id}/status", headers=owner, json={"status": status})
        assert response.status_code == 200, response.json()


def test_end_to_end_register_to_reporting(api):
    registered = api.post(
        "/customers",
        json={"full_name": "Dana Customer", "email": "dana@example.com", "phone": "250-555-0199", "password": TEST_PASSWORD},
    )
    assert registered.status_code == 201
    customer = sign_in(api, "dana@example.com")
    owner = sign_in(api, "owner@example.com")
    reporter = sign_in(api, "admin@example.com")

    assert api.get("/restaurants/rest_001", headers=customer).status_code == 200
    available_menu = api.get("/restaurants/rest_001/menu", headers=customer)
    assert available_menu.status_code == 200
    menu_item_id = available_menu.json()["items"][0]["id"]

    order_id = place_order(api, customer, menu_item_id)
    assert api.get(f"/orders/{order_id}", headers=customer).json()["status"] == "placed"
    cancelled_order_id = place_order(api, customer)
    assert api.post(f"/orders/{cancelled_order_id}/cancel", headers=customer).status_code == 200
    before_delivery = api.get("/reports", headers=reporter)
    assert before_delivery.status_code == 200
    assert all(row["delivered_orders"] == 0 for row in before_delivery.json()["revenue_by_restaurant"])

    move_to_ready(api, owner, order_id)
    delivery = api.post("/deliveries", headers=owner, json={"order_id": order_id})
    assert delivery.status_code == 201
    delivery_id = delivery.json()["delivery_id"]
    assert api.patch(f"/deliveries/{delivery_id}/driver", headers=owner, json={"driver_id": "driver_7"}).status_code == 200
    assert api.post(f"/deliveries/{delivery_id}/start", headers=owner).json()["status"] == "out_for_delivery"
    assert api.get(f"/orders/{order_id}", headers=customer).json()["status"] == "out_for_delivery"

    completed = api.post(f"/deliveries/{delivery_id}/complete", headers=owner)

    assert completed.status_code == 200
    assert completed.json()["status"] == "delivered"
    assert api.get(f"/orders/{order_id}", headers=customer).json()["status"] == "delivered"
    history = api.get(f"/customers/{registered.json()['id']}/orders", headers=customer).json()
    assert {order["status"] for order in history} == {"delivered", "cancelled"}
    reports = api.get("/reports", headers=reporter)
    assert reports.status_code == 200
    results = reports.json()
    restaurant = results["revenue_by_restaurant"][0]
    assert restaurant["restaurant_id"] == "rest_001"
    assert restaurant["total_orders"] == 2
    assert restaurant["delivered_orders"] == 1
    assert [value["amount"] for value in restaurant["revenue"]] == ["25.00"]
    assert results["revenue_by_restaurant"][1]["revenue"] == [{"currency": None, "amount": "0.00"}]
    item = results["most_ordered_items"][0]
    assert item["name"] == "Burger"
    assert item["quantity"] == 2
    assert [value["amount"] for value in item["revenue"]] == ["25.00"]
    assert results["order_counts_by_status"] == {
        "placed": 0,
        "preparing": 0,
        "ready": 0,
        "out_for_delivery": 0,
        "delivered": 1,
        "cancelled": 1,
    }


def test_delivery_rules_return_409_over_http(api):
    customer = sign_in(api, "carol@example.com")
    owner = sign_in(api, "owner@example.com")
    order_id = place_order(api, customer)

    assert api.post("/deliveries", headers=owner, json={"order_id": order_id}).status_code == 409  # not ready
    move_to_ready(api, owner, order_id)
    delivery_id = api.post("/deliveries", headers=owner, json={"order_id": order_id}).json()["delivery_id"]
    assert api.post("/deliveries", headers=owner, json={"order_id": order_id}).status_code == 409  # duplicate
    assert api.post(f"/deliveries/{delivery_id}/start", headers=owner).status_code == 409  # no driver
    assert api.post(f"/deliveries/{delivery_id}/complete", headers=owner).status_code == 409  # not out yet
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


ROLE_EMAILS = {
    "customer": "carol@example.com",
    "restaurant_owner": "owner@example.com",
    "admin": "admin@example.com",
}
PUBLIC_OPERATIONS = {
    ("get", "/health"),
    ("get", "/restaurants"),
    ("get", "/restaurants/{restaurant_id}"),
    ("get", "/restaurants/{restaurant_id}/menu"),
    ("post", "/auth/sign-in"),
    ("post", "/customers"),
}
SIGNED_IN_OPERATIONS = {("get", "/auth/me"), ("post", "/auth/sign-out")}
ROLE_OPERATIONS = {
    "customer": {
        ("get", "/customers/me"),
        ("patch", "/customers/me"),
        ("post", "/customers/me/addresses"),
        ("patch", "/customers/me/addresses/{address_id}"),
        ("delete", "/customers/me/addresses/{address_id}"),
        ("post", "/customers/me/deactivate"),
        ("get", "/cart"),
        ("post", "/cart"),
        ("delete", "/cart"),
        ("post", "/cart/items"),
        ("patch", "/cart/items/{item_id}"),
        ("delete", "/cart/items/{item_id}"),
        ("post", "/checkout"),
        ("get", "/orders/{order_id}"),
        ("get", "/customers/{customer_id}/orders"),
        ("post", "/orders/{order_id}/cancel"),
    },
    "restaurant_owner": {
        ("post", "/restaurants"),
        ("patch", "/restaurants/{restaurant_id}"),
        ("post", "/restaurants/{restaurant_id}/menu"),
        ("patch", "/restaurants/{restaurant_id}/menu/{menu_item_id}"),
        ("patch", "/orders/{order_id}/status"),
        ("post", "/orders/{order_id}/cancel"),
        ("post", "/deliveries"),
        ("get", "/deliveries"),
        ("get", "/orders"),
        ("get", "/deliveries/{delivery_id}"),
        ("patch", "/deliveries/{delivery_id}/driver"),
        ("post", "/deliveries/{delivery_id}/start"),
        ("post", "/deliveries/{delivery_id}/complete"),
    },
    "admin": {
        ("get", "/orders"),
        ("get", "/reports"),
        ("patch", "/orders/{order_id}/status"),
        ("post", "/orders/{order_id}/cancel"),
    },
}


def request_path(path):
    return "/".join("example1" if segment.startswith("{") else segment for segment in path.split("/"))


def test_openapi_documents_authentication_for_all_protected_operations(api):
    assert api.get("/docs").status_code == 200
    schema = api.get("/openapi.json").json()
    assert schema["components"]["securitySchemes"]["HTTPBearer"]["scheme"] == "bearer"
    operations = {(method, path): details for path, item in schema["paths"].items() for method, details in item.items()}
    role_operations = set.union(*ROLE_OPERATIONS.values())
    protected = SIGNED_IN_OPERATIONS | role_operations
    assert operations.keys() == protected | PUBLIC_OPERATIONS
    for method, path in protected:
        operation = operations[method, path]
        assert operation["security"] == [{"HTTPBearer": []}]
        assert "401" in operation["responses"]
        response = api.request(method, request_path(path))
        assert response.status_code == 401, (method, path, response.text)
        assert response.headers["WWW-Authenticate"] == "Bearer"
        if (method, path) in role_operations:
            assert "403" in operation["responses"]
    for operation in PUBLIC_OPERATIONS:
        assert not operations[operation].get("security")


@pytest.mark.parametrize("role", ROLE_EMAILS)
def test_roles_cannot_call_other_role_endpoints(api, role):
    headers = sign_in(api, ROLE_EMAILS[role])
    assert api.get("/auth/me", headers=headers).json()["role"] == role
    forbidden = set.union(*ROLE_OPERATIONS.values()) - ROLE_OPERATIONS.get(role, set())
    for method, path in forbidden:
        response = api.request(method, request_path(path), headers=headers)
        assert response.status_code == 403, (role, method, path, response.text)


def test_restaurant_manager_can_edit_restaurants_and_menus(api):
    headers = sign_in(api, ROLE_EMAILS["restaurant_owner"])
    response = api.post(
        "/restaurants",
        headers=headers,
        json={"name": "Cafe", "cuisine": "Canadian", "address": "25 Main St"},
    )
    assert response.status_code == 201
    restaurant_path = f"/restaurants/{response.json()['id']}"
    assert api.patch(restaurant_path, headers=headers, json={"name": "New Cafe"}).status_code == 200
    menu_response = api.post(
        f"{restaurant_path}/menu",
        headers=headers,
        json={"name": "Tea", "category": "Drinks", "price": "3.00", "is_available": True},
    )
    assert menu_response.status_code == 201, menu_response.text
    item_path = f"{restaurant_path}/menu/{menu_response.json()['id']}"
    assert api.patch(item_path, headers=headers, json={"price": "3.50"}).status_code == 200


def test_foreign_owner_cannot_manage_restaurant_menu_or_delivery(api):
    owner = sign_in(api, "owner@example.com")
    other_owner = sign_in(api, "other-owner@example.com")
    customer = sign_in(api, "carol@example.com")
    order_id = place_order(api, customer)
    move_to_ready(api, owner, order_id)

    assert api.patch("/restaurants/rest_001", headers=other_owner, json={"name": "Blocked"}).status_code == 404
    assert (
        api.post(
            "/restaurants/rest_001/menu",
            headers=other_owner,
            json={"name": "Tea", "category": "Drinks", "price": "3.00", "is_available": True},
        ).status_code
        == 404
    )
    assert api.patch("/restaurants/rest_001/menu/item_001", headers=other_owner, json={"price": "1.00"}).status_code == 404
    assert api.get("/restaurants/rest_001/menu").json()["items"][0]["price"] == "12.50"
    assert api.post("/deliveries", headers=other_owner, json={"order_id": order_id}).status_code == 404

    delivery = api.post("/deliveries", headers=owner, json={"order_id": order_id})
    assert delivery.status_code == 201
    path = f"/deliveries/{delivery.json()['delivery_id']}"
    assert api.get(path, headers=other_owner).status_code == 404
    assert api.patch(f"{path}/driver", headers=other_owner, json={"driver_id": "foreign"}).status_code == 404
    assert api.post(f"{path}/start", headers=other_owner).status_code == 404
    assert api.post(f"{path}/complete", headers=other_owner).status_code == 404
    assert api.get(path, headers=owner).json()["status"] == "awaiting_driver"


def test_admin_retains_kitchen_and_cancellation_permissions(api):
    customer = sign_in(api, "carol@example.com")
    admin = sign_in(api, "admin@example.com")
    order_id = place_order(api, customer)
    assert api.patch(f"/orders/{order_id}/status", headers=admin, json={"status": "preparing"}).status_code == 200
    assert api.post(f"/orders/{order_id}/cancel", headers=admin).json()["status"] == "cancelled"


def test_failed_restaurant_creation_removes_new_ownership(api, monkeypatch):
    from backend.app.repositories.restaurant_repository import RestaurantRepository

    owner = sign_in(api, "owner@example.com")
    initial = api.get("/auth/me", headers=owner).json()["owned_restaurant_ids"]

    def fail_create(repository, restaurant):
        raise OSError("restaurant storage unavailable")

    with monkeypatch.context() as failure:
        failure.setattr(RestaurantRepository, "create", fail_create)
        with pytest.raises(OSError, match="restaurant storage unavailable"):
            api.post("/restaurants", headers=owner, json={"name": "Cafe", "cuisine": "Canadian", "address": "25 Main St"})
    assert api.get("/auth/me", headers=owner).json()["owned_restaurant_ids"] == initial


def test_staff_lists_are_restaurant_scoped_and_filter_status(api):
    owner = sign_in(api, "owner@example.com")
    other = sign_in(api, "other-owner@example.com")
    customer = sign_in(api, "carol@example.com")
    admin = sign_in(api, "admin@example.com")
    other_menu = api.post(
        "/restaurants/rest_002/menu",
        headers=other,
        json={
            "name": "Soup",
            "category": "Mains",
            "price": "8.00",
            "is_available": True,
        },
    )
    assert other_menu.status_code == 201
    own_order = place_order(api, customer)
    other_order = place_order(api, customer, other_menu.json()["id"], "rest_002")
    move_to_ready(api, owner, own_order)

    first = api.get("/orders?status=ready", headers=owner)
    assert first.status_code == 200
    assert [order["order_id"] for order in first.json()] == [own_order]
    assert api.get("/orders?status=ready", headers=other).json() == []
    assert {order["order_id"] for order in api.get("/orders", headers=admin).json()} == {own_order, other_order}
    assert api.get("/orders?status=unknown", headers=owner).status_code == 422

    move_to_ready(api, other, other_order)
    first_delivery = api.post("/deliveries", headers=owner, json={"order_id": own_order})
    second_delivery = api.post("/deliveries", headers=other, json={"order_id": other_order})
    assert first_delivery.status_code == second_delivery.status_code == 201
    assert api.get("/deliveries", headers=owner).json() == [first_delivery.json()]
    assert api.get("/deliveries", headers=other).json() == [second_delivery.json()]
    assert api.get("/deliveries", headers=admin).status_code == 403
