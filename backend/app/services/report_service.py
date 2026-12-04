from collections import Counter, defaultdict
from datetime import datetime, timezone
from decimal import Decimal
from typing import get_args

from backend.app.models.order_model import OrderStatus
from backend.app.models.report_model import CurrencyRevenue, OrderedItem, OrderReports, RestaurantRevenue
from backend.app.services.order_service import OrderService
from backend.app.services.restaurant_service import RestaurantService

ZERO_REVENUE = Decimal("0.00")


def revenue_rows(amounts: dict[str | None, Decimal]) -> list[CurrencyRevenue]:
    return [
        CurrencyRevenue(currency=currency, amount=amount)
        for currency, amount in sorted((amounts or {None: ZERO_REVENUE}).items(), key=lambda entry: entry[0] or "")
    ]


class ReportService:
    def __init__(self, order_service: OrderService, restaurants: RestaurantService) -> None:
        self.order_service = order_service
        self.restaurants = restaurants

    def get_reports(self) -> OrderReports:
        restaurant_names = {restaurant.id: restaurant.name for restaurant in self.restaurants.get_restaurants()}
        restaurant_snapshots: dict[str, tuple[datetime, str, str]] = {}
        status_counts = dict.fromkeys(get_args(OrderStatus), 0)
        order_counts: Counter[str] = Counter()
        delivered_counts: Counter[str] = Counter()
        restaurant_revenue: dict[str, Counter[str | None]] = defaultdict(Counter)
        item_revenue: dict[tuple[str, str], Counter[str | None]] = defaultdict(Counter)
        quantities: Counter[tuple[str, str]] = Counter()
        item_snapshots: dict[tuple[str, str], tuple[datetime, str, str]] = {}

        for order in self.order_service.get_order_snapshots():
            restaurant_id = order.restaurant_id
            status_counts[order.status] += 1
            order_counts[restaurant_id] += 1
            is_delivered = order.status == "delivered"
            # Orders written before historical snapshots do not carry a currency or restaurant name.
            currency = getattr(order, "currency", None)
            if is_delivered:
                delivered_counts[restaurant_id] += 1
                restaurant_revenue[restaurant_id][currency] += order.total

            created_at = order.created_at
            if created_at.tzinfo is None:
                created_at = created_at.replace(tzinfo=timezone.utc)
            restaurant = getattr(order, "restaurant_snapshot", None)
            if restaurant is not None:
                snapshot = (created_at, order.order_id, restaurant.name)
                if restaurant_id not in restaurant_snapshots or snapshot > restaurant_snapshots[restaurant_id]:
                    restaurant_snapshots[restaurant_id] = snapshot
            if order.status == "cancelled":
                continue
            for item in order.items:
                key = (restaurant_id, item.item_id)
                quantities[key] += item.quantity
                snapshot = (created_at, order.order_id, item.name)
                if key not in item_snapshots or snapshot > item_snapshots[key]:
                    item_snapshots[key] = snapshot
                if is_delivered:
                    item_revenue[key][currency] += item.line_total

        restaurant_ids = restaurant_names.keys() | order_counts.keys()
        for restaurant_id, snapshot in restaurant_snapshots.items():
            restaurant_names[restaurant_id] = snapshot[2]
        return OrderReports(
            revenue_by_restaurant=[
                RestaurantRevenue(
                    restaurant_id=restaurant_id,
                    restaurant_name=restaurant_names.get(restaurant_id, restaurant_id),
                    total_orders=order_counts[restaurant_id],
                    delivered_orders=delivered_counts[restaurant_id],
                    revenue=revenue_rows(restaurant_revenue[restaurant_id]),
                )
                for restaurant_id in sorted(restaurant_ids)
            ],
            most_ordered_items=[
                OrderedItem(
                    restaurant_id=key[0],
                    item_id=key[1],
                    name=item_snapshots[key][2],
                    quantity=quantities[key],
                    revenue=revenue_rows(item_revenue[key]),
                )
                for key in sorted(quantities, key=lambda key: (-quantities[key], *key))
            ],
            order_counts_by_status=status_counts,
        )
