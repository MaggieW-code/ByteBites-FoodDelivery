from collections import Counter, defaultdict
from datetime import datetime, timezone
from decimal import Decimal
from typing import TypeVar, get_args

from backend.app.models.order_model import OrderStatus
from backend.app.models.report_model import CurrencyRevenue, OrderedItem, OrderReports, RestaurantRevenue
from backend.app.services.order_service import OrderService
from backend.app.services.restaurant_service import RestaurantService

ZERO_REVENUE = Decimal("0.00")

Key = TypeVar("Key")
# (created_at, order_id, name): tuples compare in that order, so the newest order wins and the ID breaks ties.
NameSnapshot = tuple[datetime, str, str]


def revenue_rows(amounts: dict[str | None, Decimal]) -> list[CurrencyRevenue]:
    return [
        CurrencyRevenue(currency=currency, amount=amount)
        for currency, amount in sorted((amounts or {None: ZERO_REVENUE}).items(), key=lambda entry: entry[0] or "")
    ]


def _keep_newest(snapshots: dict[Key, NameSnapshot], key: Key, snapshot: NameSnapshot) -> None:
    if key not in snapshots or snapshot > snapshots[key]:
        snapshots[key] = snapshot


def _as_utc(moment: datetime) -> datetime:
    """Orders saved without a timezone are UTC."""
    return moment if moment.tzinfo is not None else moment.replace(tzinfo=timezone.utc)


class ReportService:
    def __init__(self, order_service: OrderService, restaurants: RestaurantService) -> None:
        self.order_service = order_service
        self.restaurants = restaurants

    def get_reports(self) -> OrderReports:
        restaurant_names = {restaurant.id: restaurant.name for restaurant in self.restaurants.get_restaurants()}
        restaurant_snapshots: dict[str, NameSnapshot] = {}
        status_counts = dict.fromkeys(get_args(OrderStatus), 0)
        order_counts: Counter[str] = Counter()
        delivered_counts: Counter[str] = Counter()
        restaurant_revenue: dict[str, Counter[str | None]] = defaultdict(Counter)
        item_revenue: dict[tuple[str, str], Counter[str | None]] = defaultdict(Counter)
        quantities: Counter[tuple[str, str]] = Counter()
        item_snapshots: dict[tuple[str, str], NameSnapshot] = {}

        for order in self.order_service.get_order_snapshots():
            restaurant_id = order.restaurant_id
            status_counts[order.status] += 1
            order_counts[restaurant_id] += 1
            is_delivered = order.status == "delivered"
            # Orders saved before checkout snapshots have no currency or restaurant snapshot (None).
            currency = order.currency
            if is_delivered:
                delivered_counts[restaurant_id] += 1
                restaurant_revenue[restaurant_id][currency] += order.total

            created_at = _as_utc(order.created_at)
            if order.restaurant_snapshot is not None:
                _keep_newest(restaurant_snapshots, restaurant_id, (created_at, order.order_id, order.restaurant_snapshot.name))
            if order.status == "cancelled":
                continue
            for item in order.items:
                key = (restaurant_id, item.item_id)
                quantities[key] += item.quantity
                _keep_newest(item_snapshots, key, (created_at, order.order_id, item.name))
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
