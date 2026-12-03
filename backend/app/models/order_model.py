from datetime import datetime, timezone
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from backend.app.models.accounts.account_model import DeliveryAddress

OrderIdentifier = Annotated[str, Field(strict=True, min_length=1, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")]
Money = Annotated[Decimal, Field(ge=0, decimal_places=2)]
OrderStatus = Literal["placed", "preparing", "ready", "out_for_delivery", "delivered", "cancelled"]
# Kitchen steps the restaurant sets directly. Delivery steps change only through /deliveries,
# and cancelling has its own endpoint, so neither can be set here.
KitchenStatus = Literal["preparing", "ready"]


class OrderItem(BaseModel):
    model_config = ConfigDict(frozen=True)

    item_id: OrderIdentifier
    name: str = Field(min_length=1)
    quantity: int = Field(strict=True, gt=0)
    unit_price: Money
    line_total: Money

    @model_validator(mode="after")
    def validate_line_total(self):
        expected = self.unit_price * self.quantity

        if self.line_total != expected:
            raise ValueError("Incorrect line total")

        return self


class OrderRestaurantSnapshot(BaseModel):
    model_config = ConfigDict(frozen=True)

    name: str = Field(min_length=1)
    address: str = Field(min_length=1)


class OrderDeliveryAddressSnapshot(DeliveryAddress):
    model_config = ConfigDict(frozen=True)


class Order(BaseModel):
    order_id: OrderIdentifier = Field(frozen=True)
    customer_id: OrderIdentifier = Field(frozen=True)
    restaurant_id: OrderIdentifier = Field(frozen=True)
    restaurant_snapshot: OrderRestaurantSnapshot | None = Field(default=None, frozen=True)
    delivery_address: OrderDeliveryAddressSnapshot | None = Field(default=None, frozen=True)
    currency: str | None = Field(default=None, min_length=1, frozen=True)

    items: tuple[OrderItem, ...] = Field(min_length=1, frozen=True)
    total: Money = Field(frozen=True)

    status: OrderStatus = "placed"

    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc), frozen=True)

    @model_validator(mode="after")
    def validate_total(self):
        expected = sum((item.line_total for item in self.items), Decimal("0"))

        if self.total != expected:
            raise ValueError("Incorrect order total")

        return self


class OrderStatusUpdateRequest(BaseModel):
    status: KitchenStatus
