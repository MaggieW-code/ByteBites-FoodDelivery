from decimal import Decimal
from unittest.mock import Mock

from backend.app.models.restaurant_model import Restaurant
from backend.app.services.order_service import OrderService
from backend.app.services.report_service import ReportService
from backend.app.services.restaurant_service import RestaurantService
from backend.tests.test_order_repository import make_order

QUIET_CAFE = Restaurant(id="rest_009", name="Quiet Cafe", cuisine="Cafe", address="9 Main St", rating=0.0, is_active=True)


def make_report_service(*orders) -> ReportService:
    """Reports from these orders and one restaurant that has none, with no files or HTTP."""
    order_service = Mock(spec=OrderService)
    order_service.get_order_snapshots.return_value = list(orders)
    restaurants = Mock(spec=RestaurantService)
    restaurants.get_restaurants.return_value = [QUIET_CAFE]
    return ReportService(order_service, restaurants)


def test_only_delivered_orders_earn_revenue_and_cancelled_items_are_not_ranked() -> None:
    delivered = make_order("order_001").model_copy(update={"status": "delivered", "currency": "CAD"})
    placed = make_order("order_002")
    cancelled = make_order("order_003").model_copy(update={"status": "cancelled"})

    report = make_report_service(delivered, placed, cancelled).get_reports()

    row = next(row for row in report.revenue_by_restaurant if row.restaurant_id == delivered.restaurant_id)
    assert (row.total_orders, row.delivered_orders) == (3, 1)
    assert [(revenue.currency, revenue.amount) for revenue in row.revenue] == [("CAD", Decimal("25.00"))]
    assert [(item.item_id, item.quantity) for item in report.most_ordered_items] == [("item_001", 4)]
    assert (report.order_counts_by_status["delivered"], report.order_counts_by_status["cancelled"]) == (1, 1)


def test_restaurants_without_orders_are_listed_with_zero_revenue() -> None:
    report = make_report_service().get_reports()

    [row] = report.revenue_by_restaurant
    assert (row.restaurant_id, row.restaurant_name, row.total_orders) == ("rest_009", "Quiet Cafe", 0)
    assert [(revenue.currency, revenue.amount) for revenue in row.revenue] == [(None, Decimal("0.00"))]
    assert report.most_ordered_items == []
