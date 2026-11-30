import json

import pytest

from backend.app.models.delivery_model import Delivery
from backend.app.repositories.delivery_repository import (
    DeliveryDataError,
    DeliveryNotStoredError,
    DeliveryRepository,
    DuplicateDeliveryError,
)


def make_delivery(delivery_id="deliv_001", order_id="order_001"):
    return Delivery(delivery_id=delivery_id, order_id=order_id)


def test_missing_file_means_no_deliveries(tmp_path):
    assert DeliveryRepository(tmp_path / "deliveries.json").get_all() == []


def test_create_and_look_up_by_id_and_order(tmp_path):
    repo = DeliveryRepository(tmp_path / "deliveries.json")
    delivery = repo.create(make_delivery())

    assert repo.get_by_id("deliv_001") == delivery
    assert repo.get_by_order_id("order_001") == delivery
    assert repo.get_by_id("missing") is None


def test_second_delivery_for_the_same_order_is_rejected(tmp_path):
    path = tmp_path / "deliveries.json"
    repo = DeliveryRepository(path)
    repo.create(make_delivery())
    before = path.read_bytes()

    with pytest.raises(DuplicateDeliveryError):
        repo.create(make_delivery(delivery_id="deliv_002"))

    assert path.read_bytes() == before


def test_update_replaces_only_that_delivery(tmp_path):
    repo = DeliveryRepository(tmp_path / "deliveries.json")
    repo.create(make_delivery())
    repo.create(make_delivery("deliv_002", "order_002"))

    repo.update(make_delivery().model_copy(update={"driver_id": "driver_7"}))

    assert repo.get_by_id("deliv_001").driver_id == "driver_7"
    assert repo.get_by_id("deliv_002").driver_id is None


def test_update_of_missing_delivery_raises(tmp_path):
    with pytest.raises(DeliveryNotStoredError):
        DeliveryRepository(tmp_path / "deliveries.json").update(make_delivery())


def test_invalid_record_is_reported(tmp_path):
    path = tmp_path / "deliveries.json"
    path.write_text(json.dumps([{"delivery_id": "deliv_001"}]))

    with pytest.raises(DeliveryDataError):
        DeliveryRepository(path).get_all()
