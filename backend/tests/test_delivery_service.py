from datetime import datetime, timezone

import pytest

from backend.app.models.accounts.account_model import RestaurantAccount
from backend.app.repositories.delivery_repository import DeliveryRepository
from backend.app.repositories.order_repository import OrderRepository
from backend.app.services.delivery_service import (
    DeliveryConflictError,
    DeliveryNotFoundError,
    DeliveryService,
)
from backend.app.services.order_service import OrderService
from backend.tests.auth.auth_helpers import accounts_for_owner
from backend.tests.test_order_repository import make_order

FIXED_TIME = datetime(2026, 12, 1, 12, 0, tzinfo=timezone.utc)
# Owns the restaurant of every order add_order stores, so these tests exercise delivery rules.
OWNER = RestaurantAccount(
    id="ownr_001",
    full_name="Omar Owner",
    email="omar@example.com",
    phone="+12505550100",
    is_active=True,
    owned_restaurant_ids=["rest_001"],
)


@pytest.fixture
def delivery_setup(tmp_path):
    """An order store and a delivery store in tmp_path, plus a helper to add an order with a status."""
    orders = OrderRepository(tmp_path / "orders.json")
    deliveries = DeliveryRepository(tmp_path / "deliveries.json")
    service = DeliveryService(deliveries, OrderService(orders, accounts_for_owner(OWNER)), clock=lambda: FIXED_TIME)

    def add_order(status="ready", order_id="order_001"):
        orders.save(make_order(order_id).model_copy(update={"status": status, "restaurant_id": "rest_001"}))

    return service, orders, deliveries, add_order


def test_full_delivery_moves_the_order_to_delivered(delivery_setup):
    service, orders, _, add_order = delivery_setup
    add_order("ready")

    created = service.create_delivery("order_001", owner_id=OWNER.id)
    assert created.status == "awaiting_driver"
    assert service.assign_driver(created.delivery_id, "driver_7", owner_id=OWNER.id).status == "driver_assigned"
    assert service.start_delivery(created.delivery_id, owner_id=OWNER.id).status == "out_for_delivery"
    assert orders.get_by_id("order_001").status == "out_for_delivery"

    completed = service.complete_delivery(created.delivery_id, owner_id=OWNER.id)

    assert completed.status == "delivered"
    assert completed.completed_at == FIXED_TIME
    assert orders.get_by_id("order_001").status == "delivered"


@pytest.mark.parametrize("status", ["placed", "preparing", "out_for_delivery", "delivered", "cancelled"])
def test_delivery_is_created_only_for_ready_orders(delivery_setup, status):
    service, _, deliveries, add_order = delivery_setup
    add_order(status)

    with pytest.raises(DeliveryConflictError, match="ready"):
        service.create_delivery("order_001", owner_id=OWNER.id)

    assert deliveries.get_all() == []


def test_order_gets_at_most_one_delivery(delivery_setup):
    service, _, deliveries, add_order = delivery_setup
    add_order("ready")
    service.create_delivery("order_001", owner_id=OWNER.id)

    with pytest.raises(DeliveryConflictError, match="already has a delivery"):
        service.create_delivery("order_001", owner_id=OWNER.id)

    assert len(deliveries.get_all()) == 1


def test_delivery_for_unknown_order_is_not_found(delivery_setup):
    service, *_ = delivery_setup

    with pytest.raises(DeliveryNotFoundError):
        service.create_delivery("missing", owner_id=OWNER.id)


def test_driver_is_required_before_going_out(delivery_setup):
    service, orders, _, add_order = delivery_setup
    add_order("ready")
    delivery = service.create_delivery("order_001", owner_id=OWNER.id)

    with pytest.raises(DeliveryConflictError, match="Assign a driver"):
        service.start_delivery(delivery.delivery_id, owner_id=OWNER.id)

    assert orders.get_by_id("order_001").status == "ready"


def test_driver_cannot_change_after_the_delivery_went_out(delivery_setup):
    service, _, deliveries, add_order = delivery_setup
    add_order("ready")
    delivery = service.create_delivery("order_001", owner_id=OWNER.id)
    service.assign_driver(delivery.delivery_id, "driver_7", owner_id=OWNER.id)
    service.start_delivery(delivery.delivery_id, owner_id=OWNER.id)

    with pytest.raises(DeliveryConflictError, match="before the delivery goes out"):
        service.assign_driver(delivery.delivery_id, "driver_8", owner_id=OWNER.id)

    assert deliveries.get_by_id(delivery.delivery_id).driver_id == "driver_7"


def test_cannot_complete_a_delivery_that_has_not_gone_out(delivery_setup):
    service, orders, deliveries, add_order = delivery_setup
    add_order("ready")
    delivery = service.create_delivery("order_001", owner_id=OWNER.id)
    service.assign_driver(delivery.delivery_id, "driver_7", owner_id=OWNER.id)

    with pytest.raises(DeliveryConflictError):
        service.complete_delivery(delivery.delivery_id, owner_id=OWNER.id)

    assert orders.get_by_id("order_001").status == "ready"
    assert deliveries.get_by_id(delivery.delivery_id).completed_at is None


def test_completing_twice_is_rejected(delivery_setup):
    service, _, _, add_order = delivery_setup
    add_order("ready")
    delivery = service.create_delivery("order_001", owner_id=OWNER.id)
    service.assign_driver(delivery.delivery_id, "driver_7", owner_id=OWNER.id)
    service.start_delivery(delivery.delivery_id, owner_id=OWNER.id)
    service.complete_delivery(delivery.delivery_id, owner_id=OWNER.id)

    with pytest.raises(DeliveryConflictError):
        service.complete_delivery(delivery.delivery_id, owner_id=OWNER.id)


def test_delivery_status_follows_the_order_even_if_completed_at_was_not_saved(delivery_setup, monkeypatch):
    """Order first, delivery second: if the second write fails, both still read as delivered."""
    service, orders, deliveries, add_order = delivery_setup
    add_order("ready")
    delivery = service.create_delivery("order_001", owner_id=OWNER.id)
    service.assign_driver(delivery.delivery_id, "driver_7", owner_id=OWNER.id)
    service.start_delivery(delivery.delivery_id, owner_id=OWNER.id)

    def failing_update(_delivery):
        raise OSError("disk full")

    monkeypatch.setattr(deliveries, "update", failing_update)
    with pytest.raises(OSError):
        service.complete_delivery(delivery.delivery_id, owner_id=OWNER.id)
    monkeypatch.undo()

    assert orders.get_by_id("order_001").status == "delivered"
    assert service.get_delivery(delivery.delivery_id, owner_id=OWNER.id).status == "delivered"


def test_unknown_delivery_is_not_found(delivery_setup):
    service, *_ = delivery_setup

    with pytest.raises(DeliveryNotFoundError):
        service.get_delivery("missing", owner_id=OWNER.id)


def test_orders_from_another_restaurant_look_missing(delivery_setup):
    service, orders, deliveries, _ = delivery_setup
    orders.save(make_order("order_009").model_copy(update={"status": "ready", "restaurant_id": "rest_002"}))

    with pytest.raises(DeliveryNotFoundError):
        service.create_delivery("order_009", owner_id=OWNER.id)

    assert deliveries.get_all() == []


def test_new_deliveries_use_the_injected_id_and_skip_taken_ones(delivery_setup):
    _, orders, deliveries, add_order = delivery_setup
    candidates = iter(["dlv_0001", "dlv_0001", "dlv_0002"])

    def first_free_candidate(is_taken):
        return next(candidate for candidate in candidates if not is_taken(candidate))

    service = DeliveryService(
        deliveries, OrderService(orders, accounts_for_owner(OWNER)), clock=lambda: FIXED_TIME, new_id=first_free_candidate
    )
    add_order("ready", "order_001")
    add_order("ready", "order_002")

    assert service.create_delivery("order_001", owner_id=OWNER.id).delivery_id == "dlv_0001"
    assert service.create_delivery("order_002", owner_id=OWNER.id).delivery_id == "dlv_0002"
