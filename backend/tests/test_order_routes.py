from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient

from backend.app.dependencies.auth import get_current_account
from backend.app.models.accounts.account_model import RestaurantAccount
from backend.app.models.accounts.auth_model import AuthenticatedAccount
from backend.app.repositories.order_repository import OrderRepository
from backend.app.routes.auth_dependencies import AuthenticatedCustomer, get_current_active_customer
from backend.app.routes.order_routes import get_order_service
from backend.app.services.accounts.account_service import AccountService
from backend.app.services.order_service import OrderService
from backend.tests.test_order_repository import make_order
from main import app

OWNER = AuthenticatedAccount(id="ownr_00a", role="restaurant_owner", is_active=True)


@pytest.fixture
def order_api(tmp_path, monkeypatch):
    repository = OrderRepository(tmp_path / "orders.json")
    accounts = Mock(spec=AccountService)
    accounts.get_account.return_value = RestaurantAccount(
        id=OWNER.id,
        full_name="Owner of Restaurant A",
        email="owner.a@example.com",
        phone="250-555-0100",
        is_active=True,
        owned_restaurant_ids=["rest_00a"],
    )
    monkeypatch.setitem(app.dependency_overrides, get_order_service, lambda: OrderService(repository, accounts))
    with TestClient(app) as client:
        yield client, repository


@pytest.fixture
def customer_api(order_api, monkeypatch):
    monkeypatch.setitem(
        app.dependency_overrides,
        get_current_active_customer,
        lambda: AuthenticatedCustomer(customer_id="customer_001"),
    )
    return order_api


@pytest.mark.parametrize("path", ["/orders/order_001", "/customers/customer_001/orders"])
def test_order_endpoints_require_authentication_even_with_claimed_customer(order_api, path):
    client, repository = order_api
    repository.save(make_order())

    response = client.get(path, headers={"X-Customer-ID": "customer_001"})

    assert response.status_code == 401


def test_order_detail_preserves_purchase_snapshot(customer_api):
    client, repository = customer_api
    order = repository.save(make_order())

    response = client.get(f"/orders/{order.order_id}")

    assert response.status_code == 200
    assert response.json() == order.model_dump(mode="json")
    assert response.json()["items"][0]["unit_price"] == "12.50"


def test_order_history_returns_only_owned_orders(customer_api):
    client, repository = customer_api
    owned = [repository.save(make_order(order_id)) for order_id in ("first", "second")]
    repository.save(make_order("foreign", "customer_002"))

    response = client.get("/customers/customer_001/orders")

    assert response.status_code == 200
    assert response.json() == [order.model_dump(mode="json") for order in owned]


def test_empty_order_history_returns_empty_list(customer_api):
    client, _ = customer_api

    response = client.get("/customers/customer_001/orders")

    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.parametrize("order_id", ["missing", "foreign"])
def test_missing_and_foreign_order_details_return_404(customer_api, order_id):
    client, repository = customer_api
    repository.save(make_order("foreign", "customer_002"))

    response = client.get(f"/orders/{order_id}")

    assert response.status_code == 404
    assert response.json() == {"detail": "Order not found"}


def test_foreign_order_history_returns_403(customer_api):
    client, _ = customer_api

    assert client.get("/customers/customer_002/orders").status_code == 403


def test_order_endpoints_are_documented(order_api):
    client, _ = order_api
    paths = client.get("/openapi.json").json()["paths"]

    assert {"200", "401", "403", "404"} <= paths["/orders/{order_id}"]["get"]["responses"].keys()
    assert {"200", "401", "403"} <= paths["/customers/{customer_id}/orders"]["get"]["responses"].keys()


@pytest.fixture
def owner_of_restaurant_a_api(order_api, monkeypatch):
    monkeypatch.setitem(app.dependency_overrides, get_current_account, lambda: OWNER)
    return order_api


@pytest.mark.parametrize(
    ("method", "path", "body"),
    [("patch", "/orders/order_001/status", {"status": "preparing"}), ("post", "/orders/order_001/cancel", None)],
)
def test_owner_of_restaurant_a_gets_404_for_restaurant_b_orders(owner_of_restaurant_a_api, method, path, body):
    client, repository = owner_of_restaurant_a_api
    repository.save(make_order().model_copy(update={"restaurant_id": "rest_00b"}))

    response = getattr(client, method)(path, **({"json": body} if body else {}))

    assert response.status_code == 404
    assert repository.get_by_id("order_001").status == "placed"


def test_owner_of_restaurant_a_updates_their_own_order(owner_of_restaurant_a_api):
    client, repository = owner_of_restaurant_a_api
    repository.save(make_order().model_copy(update={"restaurant_id": "rest_00a"}))

    response = client.patch("/orders/order_001/status", json={"status": "preparing"})

    assert response.status_code == 200
    assert repository.get_by_id("order_001").status == "preparing"
