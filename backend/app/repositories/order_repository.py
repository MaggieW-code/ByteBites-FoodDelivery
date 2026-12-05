import json
from pathlib import Path

from filelock import FileLock
from pydantic import ValidationError

from backend.app.models.order_model import Order
from backend.app.repositories.json_list_store import JsonListStore


class OrderDataError(Exception):
    """Order storage contains invalid data."""


class OrderDataMalformedError(OrderDataError):
    """Order storage cannot be parsed as valid UTF-8 JSON."""


class DuplicateOrderError(OrderDataError):
    """An order with the same ID already exists."""


class OrderNotStoredError(OrderDataError):
    """The order to update is not in storage."""


class StaleOrderError(Exception):
    """The stored order changed status after the caller read it."""


# Orders saved before the order lifecycle (#163) used status "created", which is now "placed".
LEGACY_ORDER_STATUSES = {"created": "placed"}


def upgrade_legacy_order_record(record):
    """Map a stored record's legacy status to its current name. Anything else is returned unchanged."""
    if isinstance(record, dict) and record.get("status") in LEGACY_ORDER_STATUSES:
        return record | {"status": LEGACY_ORDER_STATUSES[record["status"]]}
    return record


class OrderRepository:
    def __init__(self, data_path: Path):
        self.data_path = Path(data_path)

    def get_all(self) -> list[Order]:
        try:
            with self.data_path.open("r", encoding="utf-8") as file:
                data = json.load(file)
        except FileNotFoundError:
            return []
        except (json.JSONDecodeError, UnicodeDecodeError) as error:
            raise OrderDataMalformedError("Order storage contains malformed JSON") from error

        if not isinstance(data, list):
            raise OrderDataError("Order storage must contain a list")

        try:
            return [Order.model_validate(upgrade_legacy_order_record(record)) for record in data]
        except ValidationError as error:
            raise OrderDataError("Order storage contains an invalid order") from error

    def get_by_id(self, order_id: str) -> Order | None:
        for order in self.get_all():
            if order.order_id == order_id:
                return order

        return None

    def get_by_customer_id(self, customer_id: str) -> list[Order]:
        return [order for order in self.get_all() if order.customer_id == customer_id]

    def save(self, order: Order) -> Order:
        record = order.model_dump(mode="json")
        try:
            snapshot = Order.model_validate(record)
        except ValidationError as error:
            raise OrderDataError("Cannot save an invalid order") from error

        path = self.data_path.resolve()
        with self._lock(path):
            orders = self.get_all()
            if any(existing.order_id == snapshot.order_id for existing in orders):
                raise DuplicateOrderError(f"Order '{snapshot.order_id}' already exists")
            serialized = [existing.model_dump(mode="json") for existing in orders]
            serialized.append(snapshot.model_dump(mode="json"))
            JsonListStore(path).save(serialized, sync_before_replace=True)
        return snapshot
    
    def update(self, order: Order, *, expected_status: str) -> Order:
        """Update the stored order's status if it still matches the expected status."""
        path = self.data_path.resolve()
        with self._lock(path):
            orders = self.get_all()
            for index, existing in enumerate(orders):
                if existing.order_id != order.order_id:
                    continue
                if existing.status != expected_status:
                    raise StaleOrderError(f"Order '{order.order_id}' changed status; reload and retry")

                updated = existing.model_copy(update={"status": order.status})
                orders[index] = updated
                JsonListStore(path).save(
                    [stored.model_dump(mode="json") for stored in orders],
                    sync_before_replace=True,
                )
                return updated

        raise OrderNotStoredError(f"Order '{order.order_id}' is not stored")

    @staticmethod
    def _lock(path: Path) -> FileLock:
        path.parent.mkdir(parents=True, exist_ok=True)
        return FileLock(path.with_name(path.name + ".lock"), timeout=10)