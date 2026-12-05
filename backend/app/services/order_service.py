from backend.app.models.accounts.account_model import Role
from backend.app.models.order_model import KitchenStatus, Order, OrderStatus
from backend.app.repositories.order_repository import OrderRepository, StaleOrderError
from backend.app.services.accounts.account_service import AccountNotFoundError, AccountService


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
    def __init__(self, repository: OrderRepository, accounts: AccountService):
        self.repository = repository
        self.accounts = accounts

    def get_order_snapshots(self) -> list[Order]:
        """Read the persisted orders for reporting."""
        return self.repository.get_all()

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

    def list_staff_orders(self, *, requester_id: str, requester_role: Role, status: OrderStatus | None = None) -> list[Order]:
        scope = self._staff_scope(requester_id, requester_role)
        return [
            order
            for order in self.get_order_snapshots()
            if _in_scope(scope, order.restaurant_id) and (status is None or order.status == status)
        ]

    def get_order_for_staff(self, order_id: str, *, requester_id: str, requester_role: Role) -> Order:
        order = self.get_order_by_id(order_id)
        self._ensure_staff_manages(order, requester_id=requester_id, requester_role=requester_role)
        return order

    def update_kitchen_status(
        self, order_id: str, new_status: KitchenStatus, *, requester_id: str, requester_role: Role
    ) -> Order:
        """Move an order to a kitchen step. Owners may only touch orders from restaurants they own."""
        order = self.get_order_by_id(order_id)
        self._ensure_staff_manages(order, requester_id=requester_id, requester_role=requester_role)
        return self._transition(order, new_status)

    def cancel_order(self, order_id: str, *, requester_id: str, requester_role: Role) -> Order:
        """Cancel an order. Customers may cancel only their own orders, and only while `placed`.

        The check and the conditional write use the same snapshot, so if the kitchen moves the
        order on in between, the write sees a stale status and the cancel is rejected.
        """
        order = self.repository.get_by_id(order_id)
        if requester_role == "customer":
            if order is None or order.customer_id != requester_id:
                raise OrderNotFoundError
            if order.status != "placed":
                raise InvalidOrderTransitionError("Customers can cancel an order only while it is 'placed'")
        else:
            if order is None:
                raise OrderNotFoundError
            self._ensure_staff_manages(order, requester_id=requester_id, requester_role=requester_role)
        return self._transition(order, "cancelled")

    def change_status(self, order_id: str, new_status: OrderStatus) -> Order:
        """Move an order to `new_status` with no requester check. For other services (deliveries)."""
        return self._transition(self.get_order_by_id(order_id), new_status)

    def _ensure_staff_manages(self, order: Order, *, requester_id: str, requester_role: Role) -> None:
        """Admins manage every order; an owner only orders from restaurants they own.

        A foreign order raises `OrderNotFoundError`, so owners can't probe other restaurants' orders.
        """
        try:
            scope = self._staff_scope(requester_id, requester_role)
        except OrderAccessDeniedError as error:
            raise OrderNotFoundError from error
        if not _in_scope(scope, order.restaurant_id):
            raise OrderNotFoundError

    def _staff_scope(self, requester_id: str, requester_role: Role) -> set[str] | None:
        """The restaurant IDs this staff member manages; `None` means every restaurant (admins)."""
        if requester_role == "admin":
            return None
        if requester_role != "restaurant_owner":
            raise OrderAccessDeniedError("Staff order access is required")
        try:
            owner = self.accounts.get_restaurant_owner(requester_id)
        except AccountNotFoundError as error:
            raise OrderAccessDeniedError("An active restaurant owner is required") from error
        return set(owner.owned_restaurant_ids)

    def _transition(self, order: Order, new_status: OrderStatus) -> Order:
        """Write `new_status` only if the stored order still has the status of this snapshot."""
        if new_status not in ALLOWED_ORDER_TRANSITIONS[order.status]:
            raise InvalidOrderTransitionError(f"Cannot change order status from '{order.status}' to '{new_status}'")
        updated = order.model_copy(update={"status": new_status})
        try:
            return self.repository.update(updated, expected_status=order.status)
        except StaleOrderError as error:
            raise InvalidOrderTransitionError("Order status changed while updating; reload and retry") from error


def _in_scope(scope: set[str] | None, restaurant_id: str) -> bool:
    return scope is None or restaurant_id in scope
