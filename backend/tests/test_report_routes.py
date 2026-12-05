import pytest

from backend.app.dependencies.auth import get_current_account
from backend.app.models.accounts.auth_model import AuthenticatedAccount
from main import app


def order(order_id, status, *, restaurant_id="rest_001", item_id="item_001", quantity=1, name="Burger"):
    return {
        "order_id": order_id,
        "customer_id": "cust_001",
        "restaurant_id": restaurant_id,
        "status": status,
        "created_at": "2026-11-23T12:00:00Z",
        "items": [
            {
                "item_id": item_id,
                "name": name,
                "quantity": quantity,
                "unit_price": "0.10",
                "line_total": f"{quantity / 10:.2f}",
            }
        ],
        "total": f"{quantity / 10:.2f}",
    }


def enable_reports(monkeypatch, orders_path):
    monkeypatch.setenv("ORDERS_PATH", str(orders_path))
    account = AuthenticatedAccount(id="report01", role="admin")
    monkeypatch.setitem(app.dependency_overrides, get_current_account, lambda: account)


def test_reports_group_historical_orders_and_rank_items_deterministically(client, monkeypatch, write_json):
    orders_path = write_json(
        "orders.json",
        [
            order("order_006", "delivered", restaurant_id="rest_002", quantity=3, name="Taco"),
            order("order_005", "ready", item_id="item_002", quantity=3, name="Fries"),
            order("order_004", "cancelled", quantity=50, name="Cancelled item"),
            order("order_003", "created", name="New Burger"),
            order("order_002", "delivered", name="Original Burger"),
            order("order_001", "delivered", name="Original Burger"),
        ],
    )
    enable_reports(monkeypatch, orders_path)
    original = orders_path.read_bytes()

    first = client.get("/reports")
    assert first.status_code == 200
    assert first.json() == {
        "revenue_by_restaurant": [
            {
                "restaurant_id": "rest_001",
                "restaurant_name": "Sushi",
                "total_orders": 5,
                "delivered_orders": 2,
                "revenue": [{"currency": None, "amount": "0.20"}],
            },
            {
                "restaurant_id": "rest_002",
                "restaurant_name": "Pizza",
                "total_orders": 1,
                "delivered_orders": 1,
                "revenue": [{"currency": None, "amount": "0.30"}],
            },
            {
                "restaurant_id": "rest_003",
                "restaurant_name": "Ramen",
                "total_orders": 0,
                "delivered_orders": 0,
                "revenue": [{"currency": None, "amount": "0.00"}],
            },
        ],
        "most_ordered_items": [
            {
                "restaurant_id": "rest_001",
                "item_id": "item_001",
                "name": "New Burger",
                "quantity": 3,
                "revenue": [{"currency": None, "amount": "0.20"}],
            },
            {
                "restaurant_id": "rest_001",
                "item_id": "item_002",
                "name": "Fries",
                "quantity": 3,
                "revenue": [{"currency": None, "amount": "0.00"}],
            },
            {
                "restaurant_id": "rest_002",
                "item_id": "item_001",
                "name": "Taco",
                "quantity": 3,
                "revenue": [{"currency": None, "amount": "0.30"}],
            },
        ],
        "order_counts_by_status": {
            "placed": 1,
            "preparing": 0,
            "ready": 1,
            "out_for_delivery": 0,
            "delivered": 3,
            "cancelled": 1,
        },
    }
    assert client.get("/reports").json() == first.json()
    assert orders_path.read_bytes() == original
    assert client.post("/reports").status_code == 405


@pytest.mark.parametrize("restaurant_records", [[]])
def test_reports_return_zero_counts_for_missing_store(client, monkeypatch, tmp_path):
    orders_path = tmp_path / "orders.json"
    enable_reports(monkeypatch, orders_path)

    response = client.get("/reports")

    assert response.status_code == 200
    assert response.json() == {
        "revenue_by_restaurant": [],
        "most_ordered_items": [],
        "order_counts_by_status": {
            "placed": 0,
            "preparing": 0,
            "ready": 0,
            "out_for_delivery": 0,
            "delivered": 0,
            "cancelled": 0,
        },
    }
    assert not orders_path.exists()


def test_reports_use_saved_restaurant_name_and_separate_currencies(client, monkeypatch, write_json):
    historical_restaurant = {"name": "Original Sushi", "address": "1 Historic Street"}
    saved = [
        {**order("currency1", "delivered"), "currency": "CAD", "restaurant_snapshot": historical_restaurant},
        {**order("currency2", "delivered"), "currency": "USD", "restaurant_snapshot": historical_restaurant},
        order("legacy1", "delivered"),
    ]
    enable_reports(monkeypatch, write_json("orders.json", saved))
    response = client.get("/reports")
    assert response.status_code == 200
    report = response.json()
    row = report["revenue_by_restaurant"][0]
    assert row["restaurant_name"] == "Original Sushi"
    expected = [
        {"currency": None, "amount": "0.10"},
        {"currency": "CAD", "amount": "0.10"},
        {"currency": "USD", "amount": "0.10"},
    ]
    assert row["revenue"] == expected
    assert report["most_ordered_items"][0]["revenue"] == expected


def test_reports_name_restaurants_from_the_newest_order_even_without_a_timezone(client, monkeypatch, write_json):
    saved = [
        {**order("older001", "delivered"), "restaurant_snapshot": {"name": "Old Name", "address": "1 Main St"}},
        {
            **order("newer001", "delivered"),
            "created_at": "2026-11-24T12:00:00",
            "restaurant_snapshot": {"name": "New Name", "address": "1 Main St"},
        },
    ]
    enable_reports(monkeypatch, write_json("orders.json", saved))

    response = client.get("/reports")

    assert response.status_code == 200
    assert response.json()["revenue_by_restaurant"][0]["restaurant_name"] == "New Name"
