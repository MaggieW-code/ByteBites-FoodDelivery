import logging
from pathlib import Path

from pydantic import ValidationError

from backend.app.models.menu_model import MenuItem, StoredMenu, StoredMenuItem
from backend.app.repositories.json_list_store import DataFileMalformedError, DataFileMissingError, JsonListStore

logger = logging.getLogger(__name__)


class MenuDataNotFoundError(Exception):
    """menus.json doesn't exist."""


class MenuDataMalformedError(Exception):
    """menus.json isn't a JSON list."""


class MenuDataError(Exception):
    """A restaurant's menu record in menus.json is unusable (bad restaurant ID, currency, or items list)."""


class MenuRepository:
    """Reads are tolerant: an invalid stored item is skipped and logged, so the rest of the menu still loads.

    Writes change the raw records, so a skipped item stays in the file until someone fixes it.
    """

    def __init__(self, data_path: Path):
        self.data_path = data_path
        self.store = JsonListStore(data_path)

    def get_all(self) -> list[StoredMenu]:
        return [self._menu_from(record) for record in self._load()]

    def get_by_restaurant_id(self, restaurant_id: str) -> StoredMenu | None:
        return next((menu for menu in self.get_all() if menu.restaurant_id == restaurant_id), None)

    def find_item(self, restaurant_id: str, item_id: str) -> MenuItem | None:
        menu = self.get_by_restaurant_id(restaurant_id)
        if menu is None:
            return None
        return next(
            (MenuItem(**item.model_dump(), restaurant_id=restaurant_id) for item in menu.items if item.id == item_id),
            None,
        )

    def item_id_exists(self, item_id: str) -> bool:
        # Raw records, so a new item never reuses the ID of a skipped one
        return any(item.get("id") == item_id for menu in self._load() for item in menu.get("items", []))

    def add(self, item: MenuItem) -> None:
        with self.store.lock():
            menus = self._load()
            entry = item.model_dump(mode="json", exclude={"restaurant_id"})

            for menu in menus:
                if menu.get("restaurant_id") == item.restaurant_id:
                    menu["items"].append(entry)
                    break
            else:
                menus.append({"restaurant_id": item.restaurant_id, "currency": "CAD", "items": [entry]})

            self.store.save(menus)

    def update(self, item: MenuItem) -> None:
        with self.store.lock():
            menus = self._load()
            entry = item.model_dump(mode="json", exclude={"restaurant_id"})

            for menu in menus:
                if menu.get("restaurant_id") == item.restaurant_id:
                    for index, existing in enumerate(menu["items"]):
                        if existing.get("id") == item.id:
                            menu["items"][index] = entry

            self.store.save(menus)

    def _load(self) -> list[dict]:
        try:
            records = self.store.load()
        except DataFileMissingError as error:
            raise MenuDataNotFoundError(f"Menu data not found: {self.data_path}") from error
        except DataFileMalformedError as error:
            raise MenuDataMalformedError(f"Menu data is malformed: {self.data_path}") from error
        if not all(isinstance(record, dict) and isinstance(record.get("items"), list) for record in records):
            raise MenuDataError(f"Every menu in {self.data_path} needs an items list")
        return records

    def _menu_from(self, record: dict) -> StoredMenu:
        items = []
        for raw_item in record["items"]:
            try:
                items.append(StoredMenuItem.model_validate(raw_item))
            except ValidationError as error:
                item_id = raw_item.get("id") if isinstance(raw_item, dict) else None
                logger.warning(
                    "Skipping invalid menu item %r in restaurant %r: %s",
                    item_id,
                    record.get("restaurant_id"),
                    error,
                )
        try:
            return StoredMenu.model_validate({**record, "items": items})
        except ValidationError as error:
            raise MenuDataError(f"Invalid menu for restaurant {record.get('restaurant_id')!r}") from error
