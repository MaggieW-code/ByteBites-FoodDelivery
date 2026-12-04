from collections.abc import Callable
from datetime import datetime, timezone
from uuid import uuid4

from backend.app.models.delivery_model import Delivery, DeliveryResponse, DeliveryStatus
from backend.app.models.order_model import Order, OrderStatus
from backend.app.repositories.delivery_repository import DeliveryRepository, DuplicateDeliveryError
from backend.app.services.order_service import InvalidOrderTransitionError, OrderNotFoundError, OrderService


class DeliveryNotFoundError(Exception):
    """No delivery (or no order, when creating one) with the given ID."""


class DeliveryConflictError(Exception):
    """A delivery rule blocks the request (order not ready, already has a delivery, no driver...)."""


class DeliveryOrderMismatchError(Exception):
    """A stored delivery points at an order whose status cannot have a delivery. Data is corrupt."""


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class DeliveryService:
    """Delivery rules. The order is the single source of truth for status: this service never
    stores a delivery status, and it changes the order only through OrderService (never by
    touching orders.json), so order and delivery states cannot drift apart."""

    def __init__(
        self,
        deliveries: DeliveryRepository,
        orders: OrderService,
        clock: Callable[[], datetime] = utc_now,
    ):
        self.deliveries = deliveries
        self.orders = orders
        self.clock = clock

    def create_delivery(self, order_id: str, *, owner_id: str | None = None) -> DeliveryResponse:
        """Rule 1: only `ready` orders get a delivery. Rule 2: at most one delivery per order."""
        try:
            order = self._order(order_id, owner_id)
        except OrderNotFoundError as error:
            raise DeliveryNotFoundError(f"Order '{order_id}' not found") from error
        if order.status != "ready":
            raise DeliveryConflictError(f"Only orders that are 'ready' can get a delivery; this order is '{order.status}'")
        delivery = Delivery(delivery_id=uuid4().hex[:12], order_id=order_id, created_at=self.clock())
        try:
            self.deliveries.create(delivery)
        except DuplicateDeliveryError as error:
            raise DeliveryConflictError(f"Order '{order_id}' already has a delivery") from error
        return self._response(delivery, order)

    def list_deliveries(self, *, owner_id: str) -> list[DeliveryResponse]:
        orders = {
            order.order_id: order
            for order in self.orders.list_staff_orders(requester_id=owner_id, requester_role="restaurant_owner")
        }
        return [
            self._response(delivery, orders[delivery.order_id])
            for delivery in self.deliveries.get_all()
            if delivery.order_id in orders
        ]

    def get_delivery(self, delivery_id: str, *, owner_id: str | None = None) -> DeliveryResponse:
        delivery = self._get(delivery_id)
        return self._response(delivery, self._order_of(delivery, owner_id))

    def assign_driver(self, delivery_id: str, driver_id: str, *, owner_id: str | None = None) -> DeliveryResponse:
        """A driver can be assigned or swapped only before the delivery leaves (order `ready`)."""
        delivery = self._get(delivery_id)
        order = self._order_of(delivery, owner_id)
        if order.status != "ready":
            raise DeliveryConflictError("The driver can be changed only before the delivery goes out")
        updated = delivery.model_copy(update={"driver_id": driver_id, "assigned_at": self.clock()})
        self.deliveries.update(updated)
        return self._response(updated, order)

    def start_delivery(self, delivery_id: str, *, owner_id: str | None = None) -> DeliveryResponse:
        """Rule 3: a driver must be assigned before the order goes `out_for_delivery`."""
        delivery = self._get(delivery_id)
        self._order_of(delivery, owner_id)
        if delivery.driver_id is None:
            raise DeliveryConflictError("Assign a driver before the delivery goes out")
        order = self._move_order(delivery, "out_for_delivery")
        return self._response(delivery, order)

    def complete_delivery(self, delivery_id: str, *, owner_id: str | None = None) -> DeliveryResponse:
        """Rule 4: completing the delivery marks the order `delivered`.

        The order is updated first. If saving `completed_at` then fails, the delivery still
        reads as delivered, because its status comes from the order."""
        delivery = self._get(delivery_id)
        self._order_of(delivery, owner_id)
        order = self._move_order(delivery, "delivered")
        completed = delivery.model_copy(update={"completed_at": self.clock()})
        self.deliveries.update(completed)
        return self._response(completed, order)

    def _get(self, delivery_id: str) -> Delivery:
        delivery = self.deliveries.get_by_id(delivery_id)
        if delivery is None:
            raise DeliveryNotFoundError(f"Delivery '{delivery_id}' not found")
        return delivery

    def _order(self, order_id: str, owner_id: str | None) -> Order:
        if owner_id is None:
            return self.orders.get_order_by_id(order_id)
        return self.orders.get_order_for_staff(order_id, requester_id=owner_id, requester_role="restaurant_owner")

    def _order_of(self, delivery: Delivery, owner_id: str | None) -> Order:
        try:
            return self._order(delivery.order_id, owner_id)
        except OrderNotFoundError as error:
            if owner_id is not None:
                raise DeliveryNotFoundError(f"Delivery '{delivery.delivery_id}' not found") from error
            raise DeliveryOrderMismatchError(f"Delivery '{delivery.delivery_id}' has no order") from error

    def _move_order(self, delivery: Delivery, new_status: OrderStatus) -> Order:
        try:
            return self.orders.change_status(delivery.order_id, new_status)
        except InvalidOrderTransitionError as error:
            raise DeliveryConflictError(str(error)) from error
        except OrderNotFoundError as error:
            raise DeliveryOrderMismatchError(f"Delivery '{delivery.delivery_id}' has no order") from error

    @staticmethod
    def _response(delivery: Delivery, order: Order) -> DeliveryResponse:
        return DeliveryResponse(**delivery.model_dump(), status=derive_delivery_status(delivery, order))


def derive_delivery_status(delivery: Delivery, order: Order) -> DeliveryStatus:
    if order.status == "ready":
        return "awaiting_driver" if delivery.driver_id is None else "driver_assigned"
    if order.status in ("out_for_delivery", "delivered"):
        return order.status
    raise DeliveryOrderMismatchError(f"Order '{order.order_id}' is '{order.status}' but has a delivery")
