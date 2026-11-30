from datetime import datetime, timezone
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

from backend.app.models.order_model import OrderIdentifier

DriverId = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]

# A delivery has no status of its own: it is derived from its order's status (the single
# source of truth), so the two can never disagree. See DeliveryService.
DeliveryStatus = Literal["awaiting_driver", "driver_assigned", "out_for_delivery", "delivered"]


class Delivery(BaseModel):
    """What is stored in deliveries.json."""

    delivery_id: OrderIdentifier
    order_id: OrderIdentifier
    driver_id: DriverId | None = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    assigned_at: datetime | None = None
    completed_at: datetime | None = None


class DeliveryResponse(Delivery):
    """A stored delivery plus the status derived from its order."""

    status: DeliveryStatus


class CreateDeliveryRequest(BaseModel):
    order_id: OrderIdentifier


class AssignDriverRequest(BaseModel):
    driver_id: DriverId
