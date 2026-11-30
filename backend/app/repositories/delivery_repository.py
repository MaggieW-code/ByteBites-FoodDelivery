from pathlib import Path

from filelock import FileLock
from pydantic import ValidationError

from backend.app.models.delivery_model import Delivery
from backend.app.repositories.json_list_store import JsonListStore


class DeliveryDataError(Exception):
    """deliveries.json contains a record that is not a valid delivery."""


class DuplicateDeliveryError(Exception):
    """The order already has a delivery."""


class DeliveryNotStoredError(Exception):
    """The delivery to update is not in storage."""


class DeliveryRepository:
    """Owns deliveries.json. A missing file means no deliveries yet."""

    def __init__(self, data_path: Path):
        self.data_path = Path(data_path)
        self.store = JsonListStore(self.data_path, is_missing_file_empty=True)

    def get_all(self) -> list[Delivery]:
        try:
            return [Delivery.model_validate(record) for record in self.store.load()]
        except ValidationError as error:
            raise DeliveryDataError("Delivery storage contains an invalid delivery") from error

    def get_by_id(self, delivery_id: str) -> Delivery | None:
        return next((delivery for delivery in self.get_all() if delivery.delivery_id == delivery_id), None)

    def get_by_order_id(self, order_id: str) -> Delivery | None:
        return next((delivery for delivery in self.get_all() if delivery.order_id == order_id), None)

    def create(self, delivery: Delivery) -> Delivery:
        """Store a new delivery. The duplicate check runs inside the lock, so two concurrent
        requests cannot both create a delivery for the same order."""
        with self._lock():
            deliveries = self.get_all()
            if any(existing.order_id == delivery.order_id for existing in deliveries):
                raise DuplicateDeliveryError(f"Order '{delivery.order_id}' already has a delivery")
            deliveries.append(delivery)
            self._save(deliveries)
        return delivery

    def update(self, delivery: Delivery) -> Delivery:
        with self._lock():
            deliveries = self.get_all()
            for index, existing in enumerate(deliveries):
                if existing.delivery_id == delivery.delivery_id:
                    deliveries[index] = delivery
                    break
            else:
                raise DeliveryNotStoredError(f"Delivery '{delivery.delivery_id}' is not stored")
            self._save(deliveries)
        return delivery

    def _save(self, deliveries: list[Delivery]) -> None:
        self.store.save([delivery.model_dump(mode="json") for delivery in deliveries])

    def _lock(self) -> FileLock:
        path = self.data_path.resolve()
        path.parent.mkdir(parents=True, exist_ok=True)
        # Lock a separate file so replacing the data file cannot invalidate the lock.
        return FileLock(path.with_name(path.name + ".lock"), timeout=10)
