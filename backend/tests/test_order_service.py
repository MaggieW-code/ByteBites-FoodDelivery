from unittest.mock import Mock

import pytest

from backend.app.repositories.order_repository import OrderRepository, StaleOrderError
from backend.app.services.order_service import (
    ALLOWED_ORDER_TRANSITIONS,
    InvalidOrderTransitionError,
    OrderAccessDeniedError,
    OrderNotFoundError,
    OrderService,
)
from backend.tests.test_order_repository import make_order


def test_get_owned_order():
    repository = Mock(spec=OrderRepository)
    order = make_order()
    repository.get_by_id.return_value = order

    assert OrderService(repository).get_order(order.order_id, requester_id=order.customer_id) == order
    repository.get_by_id.assert_called_once_with(order.order_id)


@pytest.mark.parametrize("order_exists", [False, True])
def test_missing_and_foreign_orders_are_indistinguishable(order_exists):
    repository = Mock(spec=OrderRepository)
    repository.get_by_id.return_value = make_order() if order_exists else None

    with pytest.raises(OrderNotFoundError):
        OrderService(repository).get_order("order_001", requester_id="other_customer")


def test_history_queries_only_the_requested_owner():
    repository = Mock(spec=OrderRepository)
    order = make_order()
    repository.get_by_customer_id.return_value = [order]

    assert OrderService(repository).get_customer_orders(order.customer_id, requester_id=order.customer_id) == [order]
    repository.get_by_customer_id.assert_called_once_with(order.customer_id)


def test_foreign_history_is_rejected_before_reading_storage():
    repository = Mock(spec=OrderRepository)

    with pytest.raises(OrderAccessDeniedError):
        OrderService(repository).get_customer_orders("customer_002", requester_id="customer_001")

    repository.get_by_customer_id.assert_not_called()


# --- Order state machine ---

ALL_STATUSES = list(ALLOWED_ORDER_TRANSITIONS)
VALID_MOVES = [(start, end) for start, ends in ALLOWED_ORDER_TRANSITIONS.items() for end in ends]
INVALID_MOVES = [(start, end) for start in ALL_STATUSES for end in ALL_STATUSES if (start, end) not in VALID_MOVES]


def stored_order_with_status(tmp_path, status):
    repository = OrderRepository(tmp_path / "orders.json")
    repository.save(make_order().model_copy(update={"status": status}))
    return repository


def test_happy_path_moves_an_order_from_placed_to_delivered(tmp_path):
    repository = stored_order_with_status(tmp_path, "placed")
    service = OrderService(repository)

    for status in ["preparing", "ready", "out_for_delivery", "delivered"]:
        assert service.change_status("order_001", status).status == status

    assert repository.get_by_id("order_001").status == "delivered"


@pytest.mark.parametrize(("start", "end"), VALID_MOVES)
def test_every_allowed_transition_is_saved(tmp_path, start, end):
    repository = stored_order_with_status(tmp_path, start)

    OrderService(repository).change_status("order_001", end)

    assert repository.get_by_id("order_001").status == end


@pytest.mark.parametrize(("start", "end"), INVALID_MOVES)
def test_every_other_transition_is_rejected_and_nothing_is_saved(tmp_path, start, end):
    repository = stored_order_with_status(tmp_path, start)

    with pytest.raises(InvalidOrderTransitionError):
        OrderService(repository).change_status("order_001", end)

    assert repository.get_by_id("order_001").status == start


def test_change_status_of_unknown_order_raises_not_found(tmp_path):
    with pytest.raises(OrderNotFoundError):
        OrderService(OrderRepository(tmp_path / "orders.json")).change_status("missing", "preparing")


def test_concurrent_change_is_rejected_instead_of_overwritten():
    repository = Mock(spec=OrderRepository)
    repository.get_by_id.return_value = make_order()
    repository.update.side_effect = StaleOrderError("changed")

    with pytest.raises(InvalidOrderTransitionError, match="changed while updating"):
        OrderService(repository).change_status("order_001", "preparing")


# --- Cancelling ---


def test_customer_cancels_own_placed_order(tmp_path):
    repository = stored_order_with_status(tmp_path, "placed")

    order = OrderService(repository).cancel_order("order_001", requester_id="customer_001", requester_role="customer")

    assert order.status == "cancelled"
    assert repository.get_by_id("order_001").status == "cancelled"


def test_customer_cannot_cancel_once_the_kitchen_started(tmp_path):
    repository = stored_order_with_status(tmp_path, "preparing")

    with pytest.raises(InvalidOrderTransitionError, match="only while it is 'placed'"):
        OrderService(repository).cancel_order("order_001", requester_id="customer_001", requester_role="customer")

    assert repository.get_by_id("order_001").status == "preparing"


def test_customer_cannot_see_or_cancel_another_customers_order(tmp_path):
    repository = stored_order_with_status(tmp_path, "placed")

    with pytest.raises(OrderNotFoundError):
        OrderService(repository).cancel_order("order_001", requester_id="customer_002", requester_role="customer")

    assert repository.get_by_id("order_001").status == "placed"


@pytest.mark.parametrize(("status", "is_cancellable"), [("placed", True), ("preparing", True), ("ready", False)])
def test_restaurant_staff_cancel_follows_the_state_machine(tmp_path, status, is_cancellable):
    repository = stored_order_with_status(tmp_path, status)
    service = OrderService(repository)

    if is_cancellable:
        service.cancel_order("order_001", requester_id="ownr_001", requester_role="restaurant_owner")
        assert repository.get_by_id("order_001").status == "cancelled"
    else:
        with pytest.raises(InvalidOrderTransitionError):
            service.cancel_order("order_001", requester_id="ownr_001", requester_role="restaurant_owner")
