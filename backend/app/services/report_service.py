from collections import Counter, defaultdict
from datetime import datetime, timezone
from decimal import Decimal
from typing import get_args

from backend.app.models.order_model import OrderStatus
from backend.app.models.report_model import OrderedItem, OrderReports, RestaurantRevenue
from backend.app.services.order_service import OrderService


class ReportService:
    def __init__(self, order_service: OrderService) -> None:
        self.order_service = order_service

    def get_reports(self) -> OrderReports:
        status_counts = dict.fromkeys(get_args(OrderStatus), 0)
        revenue_by_restaurant: dict[str, Decimal] = defaultdict(lambda: Decimal("0.00"))
        quantities: Counter[tuple[str, str]] = Counter()
        item_snapshots: dict[tuple[str, str], tuple[datetime, str, str]] = {}

        for order in self.order_service.get_order_snapshots():
            status_counts[order.status] += 1
            if order.status == "delivered":
                revenue_by_restaurant[order.restaurant_id] += order.total
            if order.status == "cancelled":
                continue

            created_at = order.created_at
            if created_at.tzinfo is None:
                created_at = created_at.replace(tzinfo=timezone.utc)
            for item in order.items:
                key = (order.restaurant_id, item.item_id)
                quantities[key] += item.quantity
                snapshot = (created_at, order.order_id, item.name)
                if key not in item_snapshots or snapshot > item_snapshots[key]:
                    item_snapshots[key] = snapshot

        ranked_item_keys = sorted(quantities, key=lambda key: (-quantities[key], *key))
        return OrderReports(
            revenue_by_restaurant=[
                RestaurantRevenue(restaurant_id=restaurant_id, revenue=revenue)
                for restaurant_id, revenue in sorted(revenue_by_restaurant.items())
            ],
            most_ordered_items=[
                OrderedItem(
                    restaurant_id=restaurant_id,
                    item_id=item_id,
                    name=item_snapshots[restaurant_id, item_id][2],
                    quantity=quantities[restaurant_id, item_id],
                )
                for restaurant_id, item_id in ranked_item_keys
            ],
            order_counts_by_status=status_counts,
        )
