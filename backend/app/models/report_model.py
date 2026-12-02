from pydantic import BaseModel, Field

from backend.app.models.order_model import Money, OrderIdentifier, OrderStatus


class RestaurantRevenue(BaseModel):
    restaurant_id: OrderIdentifier
    revenue: Money


class OrderedItem(BaseModel):
    restaurant_id: OrderIdentifier
    item_id: OrderIdentifier
    name: str = Field(strict=True, min_length=1)
    quantity: int = Field(strict=True, gt=0)


class OrderReports(BaseModel):
    revenue_by_restaurant: list[RestaurantRevenue]
    most_ordered_items: list[OrderedItem]
    order_counts_by_status: dict[OrderStatus, int]
