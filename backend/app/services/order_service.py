from backend.app.models.accounts.account_model import Role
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

    def get_order_by_id(self, order_id: str) -> Order:
        """Look up any order. For staff and other services; customers use `get_order`."""
        order = self.repository.get_by_id(order_id)
        if order is None:
            raise OrderNotFoundError
        return order

    def cancel_order(self, order_id: str, *, requester_id: str, requester_role: Role) -> Order:
        """Cancel an order. Customers may cancel only their own orders, and only while `placed`."""
        order = self.repository.get_by_id(order_id)
        if requester_role == "customer":
            if order is None or order.customer_id != requester_id:
                raise OrderNotFoundError
            if order.status != "placed":
                raise InvalidOrderTransitionError("Customers can cancel an order only while it is 'placed'")
        return self.change_status(order_id, "cancelled")

    def change_status(self, order_id: str, new_status: OrderStatus) -> Order:
        """Move an order to `new_status` if the state machine allows it."""
        order = self.get_order_by_id(order_id)
        if new_status not in ALLOWED_ORDER_TRANSITIONS[order.status]:
            raise InvalidOrderTransitionError(f"Cannot change order status from '{order.status}' to '{new_status}'")
        updated = order.model_copy(update={"status": new_status})
        try:
            return self.repository.update(updated, expected_status=order.status)
        except StaleOrderError as error:
            raise InvalidOrderTransitionError("Order status changed while updating; reload and retry") from error
