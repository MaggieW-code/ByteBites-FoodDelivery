from backend.app.models.menu_model import CreateMenuItemRequest, Menu, MenuItem, UpdateMenuItemRequest
from backend.app.models.restaurant_model import Restaurant
from backend.app.repositories.menu_repository import (
    MenuDataError,
    MenuDataMalformedError,
    MenuDataNotFoundError,
    MenuRepository,
)
from backend.app.repositories.restaurant_repository import (
    RestaurantDataError,
    RestaurantDataMalformedError,
    RestaurantDataNotFoundError,
)
from backend.app.services.accounts.account_service import AccountNotFoundError, AccountService
from backend.app.services.ids import IdGenerator, new_unique_id
from backend.app.services.restaurant_service import RestaurantNotFoundError, RestaurantService


class MenuRestaurantNotFoundError(Exception):
    pass


class MenuRestaurantInactiveError(Exception):
    pass


class MenuItemNotFoundError(Exception):
    pass


class MenuReadError(Exception):
    pass


class MenuService:
    def __init__(
        self,
        menu_repository: MenuRepository,
        restaurants: RestaurantService,
        accounts: AccountService,
        *,
        new_id: IdGenerator = new_unique_id,
    ):
        self.menu_repository = menu_repository
        self.restaurants = restaurants
        self.accounts = accounts
        self.new_id = new_id

    def get_menu(self, restaurant_id: str, *, require_active: bool = False) -> Menu:
        menu, _ = self._read_menu(restaurant_id, require_active=require_active)
        return menu

    def get_checkout_menu(self, restaurant_id: str) -> tuple[Menu, Restaurant]:
        return self._read_menu(restaurant_id, require_active=True)

    def _read_menu(self, restaurant_id: str, *, require_active: bool) -> tuple[Menu, Restaurant]:
        try:
            restaurant = self._restaurant(restaurant_id)
            if require_active and not restaurant.is_active:
                raise MenuRestaurantInactiveError(f"Restaurant '{restaurant_id}' is inactive")
            menu = self.menu_repository.get_by_restaurant_id(restaurant_id)
            if menu is None:
                return Menu(restaurant_id=restaurant_id, currency="CAD", items=[]), restaurant
            return Menu(restaurant_id=menu.restaurant_id, currency=menu.currency, items=menu.items), restaurant
        except (
            RestaurantDataError,
            RestaurantDataMalformedError,
            RestaurantDataNotFoundError,
            MenuDataError,
            MenuDataMalformedError,
            MenuDataNotFoundError,
            OSError,
        ) as error:
            raise MenuReadError("Unable to read restaurant menu data") from error

    def _new_item_id(self) -> str:
        # item IDs must be unique across all menus, because Cart and Checkout
        # look items up by ID only
        return self.new_id(self.menu_repository.item_id_exists)

    def add_menu(self, restaurant_id: str, data: CreateMenuItemRequest, *, owner_id: str) -> MenuItem:
        self._ensure_owns(owner_id, restaurant_id)
        self._restaurant(restaurant_id)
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

    def update_menu(self, restaurant_id: str, menu_item_id: str, data: UpdateMenuItemRequest, *, owner_id: str) -> MenuItem:
        self._ensure_owns(owner_id, restaurant_id)
        item = self.menu_repository.find_item(restaurant_id, menu_item_id)
        if item is None:
            raise MenuItemNotFoundError(f"Menu item '{menu_item_id}' not found for this restaurant")

        updated = MenuItem.model_validate(item.model_dump() | data.model_dump(exclude_none=True))
        self.menu_repository.update(updated)
        return updated

    def _restaurant(self, restaurant_id: str) -> Restaurant:
        try:
            return self.restaurants.get_restaurant_by_id(restaurant_id)
        except RestaurantNotFoundError as error:
            raise MenuRestaurantNotFoundError(f"Restaurant '{restaurant_id}' not found") from error

    def _ensure_owns(self, owner_id: str, restaurant_id: str) -> None:
        try:
            self.accounts.ensure_owns(owner_id, restaurant_id)
        except AccountNotFoundError as error:
            raise MenuRestaurantNotFoundError(f"Restaurant '{restaurant_id}' not found") from error
