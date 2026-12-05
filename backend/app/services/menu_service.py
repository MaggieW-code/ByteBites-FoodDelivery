from decimal import Decimal

from backend.app.models.menu_model import CreateMenuItem, Menu, MenuItem, UpdateMenuItem
from backend.app.models.restaurant_model import Restaurant
from backend.app.repositories.menu_repository import DuplicateMenuItemIdError, MenuRepository
from backend.app.repositories.restaurant_repository import (
    RestaurantDataError,
    RestaurantDataMalformedError,
    RestaurantDataNotFoundError,
    RestaurantRepository,
)
from backend.app.services.accounts.account_service import AccountNotFoundError, AccountService
from backend.app.services.ids import IdGenerator, new_unique_id


class MenuRestaurantNotFoundError(Exception):
    pass


class MenuRestaurantInactiveError(Exception):
    pass


class MenuItemNotFoundError(Exception):
    pass


class MenuReadError(Exception):
    pass


# menus.json is in a state the service can't trust (e.g. the same item ID twice)
class MenuDataIntegrityError(Exception):
    pass


class MenuService:
    def __init__(
        self,
        menu_repository: MenuRepository,
        restaurant_repository: RestaurantRepository,
        accounts: AccountService,
        *,
        new_id: IdGenerator = new_unique_id,
    ):
        self.menu_repository = menu_repository
        self.restaurant_repository = restaurant_repository
        self.accounts = accounts
        self.new_id = new_id

    def get_menu(self, restaurant_id: str, *, require_active: bool = False) -> Menu:
        menu, _ = self._read_menu(restaurant_id, require_active=require_active)
        return menu

    def get_checkout_menu(self, restaurant_id: str) -> tuple[Menu, Restaurant]:
        menu, restaurant = self._read_menu(restaurant_id, require_active=True)
        return menu, Restaurant.model_validate(restaurant)

    def _read_menu(self, restaurant_id: str, *, require_active: bool) -> tuple[Menu, dict]:
        try:
            restaurant = self.restaurant_repository.get_by_id(restaurant_id)
            if restaurant is None:
                raise MenuRestaurantNotFoundError(f"Restaurant '{restaurant_id}' not found")
            if require_active and restaurant.get("is_active") is not True:
                raise MenuRestaurantInactiveError(f"Restaurant '{restaurant_id}' is inactive")
            menu = self.menu_repository.get_by_restaurant_id(restaurant_id)
            if menu is None:
                return Menu(restaurant_id=restaurant_id, currency="CAD", items=[]), restaurant
            return Menu(**menu), restaurant
        except (
            RestaurantDataError,
            RestaurantDataMalformedError,
            RestaurantDataNotFoundError,
            OSError,
            ValueError,
            KeyError,
            TypeError,
        ) as error:
            raise MenuReadError("Unable to read restaurant menu data") from error

    def get_menu_item(self, menu_item_id: str) -> MenuItem:
        try:
            record = self.menu_repository.find_item_by_id(menu_item_id)
        except DuplicateMenuItemIdError as error:
            raise MenuDataIntegrityError(str(error)) from error
        if record is None:
            raise MenuItemNotFoundError(f"Menu item '{menu_item_id}' not found")
        restaurant = self.restaurant_repository.get_by_id(record["restaurant_id"])
        if restaurant is None:
            raise MenuRestaurantNotFoundError(f"Restaurant '{record['restaurant_id']}' not found")
        if not restaurant["is_active"]:
            raise MenuRestaurantInactiveError(f"Restaurant '{record['restaurant_id']}' not active")
        item = MenuItem(
            **{
                "category": "uncategorized",
                **record,
                "price": Decimal(str(record["price"])),
            }
        )
        return item

    def _new_item_id(self) -> str:
        # item IDs must be unique across all menus, because Cart and Checkout
        # look items up by ID only
        return self.new_id(self.menu_repository.item_id_exists)

    def add_menu(self, restaurant_id: str, data: CreateMenuItem, *, owner_id: str) -> MenuItem:
        self._ensure_owns(owner_id, restaurant_id)
        if self.restaurant_repository.get_by_id(restaurant_id) is None:
            raise MenuRestaurantNotFoundError(f"Restaurant '{restaurant_id}' not found")
        item = MenuItem(
            id=self._new_item_id(),
            restaurant_id=restaurant_id,
            name=data.name,
            category=data.category,
            price=data.price,
            is_available=data.is_available,
            description=data.description,
        )
        self.menu_repository.add(item)
        return item

    def update_menu(self, restaurant_id: str, menu_item_id: str, data: UpdateMenuItem, *, owner_id: str) -> MenuItem:
        self._ensure_owns(owner_id, restaurant_id)
        record = self.menu_repository.find_item(restaurant_id, menu_item_id)
        if record is None:
            raise MenuItemNotFoundError("Menu item not found for this restaurant")

        item = MenuItem(
            **{
                "category": "uncategorized",
                **record,
                "price": Decimal(str(record["price"])),
                "restaurant_id": restaurant_id,
            }
        )
        updated = item.model_copy(update=data.model_dump(exclude_none=True))
        self.menu_repository.update(updated)
        return updated

    def _ensure_owns(self, owner_id: str, restaurant_id: str) -> None:
        try:
            self.accounts.ensure_owns(owner_id, restaurant_id)
        except AccountNotFoundError as error:
            raise MenuRestaurantNotFoundError(f"Restaurant '{restaurant_id}' not found") from error
