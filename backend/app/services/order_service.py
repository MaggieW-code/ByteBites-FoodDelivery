from backend.app.models.order_model import Order, OrderStatus
from backend.app.repositories.order_repository import OrderRepository, StaleOrderError


class OrderNotFoundError(Exception):
    """No order with the given ID is visible to the customer."""


class OrderAccessDeniedError(Exception):
    """The requested order history belongs to another customer."""


class InvalidOrderTransitionError(Exception):
    """The order cannot move from its current status to the requested one."""


# The order state machine: each status maps to the statuses it may move to next.
# `delivered` and `cancelled` are final, so nothing can follow them.
ALLOWED_ORDER_TRANSITIONS: dict[OrderStatus, frozenset[OrderStatus]] = {
    "placed": frozenset({"preparing", "cancelled"}),
    "preparing": frozenset({"ready", "cancelled"}),
    "ready": frozenset({"out_for_delivery"}),
    "out_for_delivery": frozenset({"delivered"}),
    "delivered": frozenset(),
    "cancelled": frozenset(),
}


class OrderService:
    def __init__(self, repository: OrderRepository):
        self.repository = repository

    def get_order(self, order_id: str, *, requester_id: str) -> Order:
        order = self.repository.get_by_id(order_id)
        if order is None or order.customer_id != requester_id:
            raise OrderNotFoundError
        return order

    def get_customer_orders(self, customer_id: str, *, requester_id: str) -> list[Order]:
        if customer_id != requester_id:
            raise OrderAccessDeniedError
        return self.repository.get_by_customer_id(customer_id)

    def change_status(self, order_id: str, new_status: OrderStatus) -> Order:
        """Move an order to `new_status` if the state machine allows it."""
        order = self.repository.get_by_id(order_id)
        if order is None:
            raise OrderNotFoundError
        if new_status not in ALLOWED_ORDER_TRANSITIONS[order.status]:
            raise InvalidOrderTransitionError(f"Cannot change order status from '{order.status}' to '{new_status}'")
        updated = order.model_copy(update={"status": new_status})
        try:
            return self.repository.update(updated, expected_status=order.status)
        except StaleOrderError as error:
            raise InvalidOrderTransitionError("Order status changed while updating; reload and retry") from error
