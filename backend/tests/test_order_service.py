from unittest.mock import Mock

import pytest

from backend.app.models.accounts.account_model import RestaurantAccount
from backend.app.repositories.order_repository import OrderRepository, StaleOrderError
from backend.app.services.accounts.account_service import AccountNotFoundError
from backend.app.services.order_service import (
    ALLOWED_ORDER_TRANSITIONS,
    InvalidOrderTransitionError,
    OrderAccessDeniedError,
    OrderNotFoundError,
    OrderService,
)
from backend.tests.auth.auth_helpers import accounts_for_owner
from backend.tests.test_order_repository import make_order

RESTAURANT_A = "rest_00a"
RESTAURANT_B = "rest_00b"
OWNER_ID = "ownr_001"


def make_service(repository, *owned_restaurant_ids):
    """An OrderService whose signed-in owner (`OWNER_ID`) owns `owned_restaurant_ids`."""
    owner = RestaurantAccount(
        id=OWNER_ID,
        full_name="Restaurant Owner",
        email="owner@example.com",
        phone="250-555-0100",
        is_active=True,
        owned_restaurant_ids=list(owned_restaurant_ids),
    )
    return OrderService(repository, accounts_for_owner(owner))


def test_get_owned_order():
    repository = Mock(spec=OrderRepository)
    order = make_order()
    repository.get_by_id.return_value = order

    assert make_service(repository).get_order(order.order_id, requester_id=order.customer_id) == order
    repository.get_by_id.assert_called_once_with(order.order_id)


@pytest.mark.parametrize("order_exists", [False, True])
def test_missing_and_foreign_orders_are_indistinguishable(order_exists):
    repository = Mock(spec=OrderRepository)
    repository.get_by_id.return_value = make_order() if order_exists else None

    with pytest.raises(OrderNotFoundError):
        make_service(repository).get_order("order_001", requester_id="other_customer")


def test_history_queries_only_the_requested_owner():
    repository = Mock(spec=OrderRepository)
    order = make_order()
    repository.get_by_customer_id.return_value = [order]

    assert make_service(repository).get_customer_orders(order.customer_id, requester_id=order.customer_id) == [order]
    repository.get_by_customer_id.assert_called_once_with(order.customer_id)


def test_foreign_history_is_rejected_before_reading_storage():
    repository = Mock(spec=OrderRepository)

    with pytest.raises(OrderAccessDeniedError):
        make_service(repository).get_customer_orders("customer_002", requester_id="customer_001")

    repository.get_by_customer_id.assert_not_called()


# --- Order state machine ---

ALL_STATUSES = list(ALLOWED_ORDER_TRANSITIONS)
VALID_MOVES = [(start, end) for start, ends in ALLOWED_ORDER_TRANSITIONS.items() for end in ends]
INVALID_MOVES = [(start, end) for start in ALL_STATUSES for end in ALL_STATUSES if (start, end) not in VALID_MOVES]


def stored_order_with_status(tmp_path, status, restaurant_id=RESTAURANT_B):
    repository = OrderRepository(tmp_path / "orders.json")
    repository.save(make_order().model_copy(update={"status": status, "restaurant_id": restaurant_id}))
    return repository


def test_happy_path_moves_an_order_from_placed_to_delivered(tmp_path):
    repository = stored_order_with_status(tmp_path, "placed")
    service = make_service(repository)

    for status in ["preparing", "ready", "out_for_delivery", "delivered"]:
        assert service.change_status("order_001", status).status == status

    assert repository.get_by_id("order_001").status == "delivered"


@pytest.mark.parametrize(("start", "end"), VALID_MOVES)
def test_every_allowed_transition_is_saved(tmp_path, start, end):
    repository = stored_order_with_status(tmp_path, start)

    make_service(repository).change_status("order_001", end)

    assert repository.get_by_id("order_001").status == end


@pytest.mark.parametrize(("start", "end"), INVALID_MOVES)
def test_every_other_transition_is_rejected_and_nothing_is_saved(tmp_path, start, end):
    repository = stored_order_with_status(tmp_path, start)

    with pytest.raises(InvalidOrderTransitionError):
        make_service(repository).change_status("order_001", end)

    assert repository.get_by_id("order_001").status == start


def test_change_status_of_unknown_order_raises_not_found(tmp_path):
    with pytest.raises(OrderNotFoundError):
        make_service(OrderRepository(tmp_path / "orders.json")).change_status("missing", "preparing")


def test_concurrent_change_is_rejected_instead_of_overwritten():
    repository = Mock(spec=OrderRepository)
    repository.get_by_id.return_value = make_order()
    repository.update.side_effect = StaleOrderError("changed")

    with pytest.raises(InvalidOrderTransitionError, match="changed while updating"):
        make_service(repository).change_status("order_001", "preparing")


# --- Cancelling ---


def test_customer_cancels_own_placed_order(tmp_path):
    repository = stored_order_with_status(tmp_path, "placed")

    order = make_service(repository).cancel_order("order_001", requester_id="customer_001", requester_role="customer")

    assert order.status == "cancelled"
    assert repository.get_by_id("order_001").status == "cancelled"


def test_customer_cannot_cancel_once_the_kitchen_started(tmp_path):
    repository = stored_order_with_status(tmp_path, "preparing")

    with pytest.raises(InvalidOrderTransitionError, match="only while it is 'placed'"):
        make_service(repository).cancel_order("order_001", requester_id="customer_001", requester_role="customer")

    assert repository.get_by_id("order_001").status == "preparing"


def test_customer_cannot_see_or_cancel_another_customers_order(tmp_path):
    repository = stored_order_with_status(tmp_path, "placed")

    with pytest.raises(OrderNotFoundError):
        make_service(repository).cancel_order("order_001", requester_id="customer_002", requester_role="customer")

    assert repository.get_by_id("order_001").status == "placed"


@pytest.mark.parametrize(("status", "is_cancellable"), [("placed", True), ("preparing", True), ("ready", False)])
def test_restaurant_staff_cancel_follows_the_state_machine(tmp_path, status, is_cancellable):
    repository = stored_order_with_status(tmp_path, status)
    service = make_service(repository, RESTAURANT_B)

    if is_cancellable:
        service.cancel_order("order_001", requester_id=OWNER_ID, requester_role="restaurant_owner")
        assert repository.get_by_id("order_001").status == "cancelled"
    else:
        with pytest.raises(InvalidOrderTransitionError):
            service.cancel_order("order_001", requester_id=OWNER_ID, requester_role="restaurant_owner")


def test_customer_cancel_is_rejected_if_the_kitchen_starts_between_check_and_write(tmp_path):
    """Regression: the cancel must write against the snapshot it checked, not a fresh re-read."""
    repository = stored_order_with_status(tmp_path, "placed")
    read_stored_order = repository.get_by_id
    has_kitchen_started = False

    def read_then_kitchen_starts_preparing(order_id):
        nonlocal has_kitchen_started
        snapshot = read_stored_order(order_id)
        if not has_kitchen_started:
            has_kitchen_started = True
            kitchen = OrderRepository(repository.data_path)
            kitchen.update(snapshot.model_copy(update={"status": "preparing"}), expected_status="placed")
        return snapshot

    repository.get_by_id = read_then_kitchen_starts_preparing

    with pytest.raises(InvalidOrderTransitionError, match="changed while updating"):
        make_service(repository).cancel_order("order_001", requester_id="customer_001", requester_role="customer")

    assert read_stored_order("order_001").status == "preparing"


# --- Restaurant ownership ---


def update_to_preparing(service):
    return service.update_kitchen_status("order_001", "preparing", requester_id=OWNER_ID, requester_role="restaurant_owner")


def cancel_as_owner(service):
    return service.cancel_order("order_001", requester_id=OWNER_ID, requester_role="restaurant_owner")


@pytest.mark.parametrize("staff_action", [update_to_preparing, cancel_as_owner])
def test_owner_of_restaurant_a_cannot_change_an_order_from_restaurant_b(tmp_path, staff_action):
    repository = stored_order_with_status(tmp_path, "placed", restaurant_id=RESTAURANT_B)

    with pytest.raises(OrderNotFoundError):
        staff_action(make_service(repository, RESTAURANT_A))

    assert repository.get_by_id("order_001").status == "placed"


@pytest.mark.parametrize(("staff_action", "expected"), [(update_to_preparing, "preparing"), (cancel_as_owner, "cancelled")])
def test_owner_changes_an_order_from_their_own_restaurant(tmp_path, staff_action, expected):
    repository = stored_order_with_status(tmp_path, "placed", restaurant_id=RESTAURANT_B)

    assert staff_action(make_service(repository, RESTAURANT_A, RESTAURANT_B)).status == expected
    assert repository.get_by_id("order_001").status == expected


def test_admin_changes_any_restaurants_order_without_an_ownership_lookup(tmp_path):
    repository = stored_order_with_status(tmp_path, "placed", restaurant_id=RESTAURANT_B)
    service = make_service(repository)

    service.update_kitchen_status("order_001", "preparing", requester_id="admin001", requester_role="admin")
    order = service.cancel_order("order_001", requester_id="admin001", requester_role="admin")

    assert order.status == "cancelled"
    service.accounts.get_restaurant_owner.assert_not_called()


def test_admin_lists_every_restaurants_orders(tmp_path):
    repository = stored_order_with_status(tmp_path, "placed", restaurant_id=RESTAURANT_B)

    orders = make_service(repository).list_staff_orders(requester_id="admin001", requester_role="admin")

    assert [order.order_id for order in orders] == ["order_001"]


def test_non_staff_are_denied_the_staff_list_and_never_see_a_staff_order(tmp_path):
    repository = stored_order_with_status(tmp_path, "placed", restaurant_id=RESTAURANT_A)
    service = make_service(repository, RESTAURANT_A)

    with pytest.raises(OrderAccessDeniedError):
        service.list_staff_orders(requester_id="cust_001", requester_role="customer")
    with pytest.raises(OrderNotFoundError):
        service.get_order_for_staff("order_001", requester_id="cust_001", requester_role="customer")


def test_an_owner_who_is_no_longer_active_loses_staff_access(tmp_path):
    repository = stored_order_with_status(tmp_path, "placed", restaurant_id=RESTAURANT_A)
    service = make_service(repository, RESTAURANT_A)
    service.accounts.get_restaurant_owner.side_effect = AccountNotFoundError("inactive")

    with pytest.raises(OrderAccessDeniedError):
        service.list_staff_orders(requester_id=OWNER_ID, requester_role="restaurant_owner")
    with pytest.raises(OrderNotFoundError):
        update_to_preparing(service)


def test_staff_status_update_of_unknown_order_raises_not_found(tmp_path):
    with pytest.raises(OrderNotFoundError):
        update_to_preparing(make_service(OrderRepository(tmp_path / "orders.json"), RESTAURANT_A))
