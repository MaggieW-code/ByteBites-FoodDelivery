from contextlib import AbstractContextManager
from decimal import Decimal
from typing import Protocol
from uuid import NAMESPACE_URL, uuid5

from filelock import Timeout
from pydantic import TypeAdapter, ValidationError

from backend.app.models.accounts.account_model import CustomerAccount
from backend.app.models.cart_model import CheckoutCart
from backend.app.models.menu_model import Price
from backend.app.models.order_model import Order, OrderDeliveryAddressSnapshot, OrderItem, OrderRestaurantSnapshot
from backend.app.repositories.order_repository import OrderDataError, OrderRepository
from backend.app.services.accounts.account_service import AccountNotFoundError, AccountService
from backend.app.services.cart_service import CartStorageError
from backend.app.services.menu_service import (
    MenuReadError,
    MenuRestaurantInactiveError,
    MenuRestaurantNotFoundError,
    MenuService,
)
from backend.app.services.restaurant_service import RestaurantNotFoundError, RestaurantService

menu_price_adapter = TypeAdapter(Price)


class CheckoutUnavailableError(Exception):
    """The requested cart, restaurant, or menu item cannot be checked out."""


class CheckoutCartNotFoundError(CheckoutUnavailableError):
    """The selected cart could not be found for the authenticated customer."""


class CheckoutConflictError(Exception):
    """The cart is invalid or has changed since its order was saved."""


class CheckoutPersistenceError(Exception):
    """Checkout could not read or update an order or cart store."""


class CheckoutSession(Protocol):
    @property
    def cart(self) -> CheckoutCart | None: ...

    def close_cart(self) -> None:
        """Close the exact cart held by this session."""
        ...


class CheckoutCarts(Protocol):
    def checkout_session(self, customer_id: str, cart_id: str) -> AbstractContextManager[CheckoutSession]:
        """Hold the selected active cart stable through order save and closure."""
        ...


class CheckoutService:
    def __init__(
        self,
        carts: CheckoutCarts,
        menus: MenuService,
        orders: OrderRepository,
        restaurants: RestaurantService,
        accounts: AccountService,
    ):
        self.carts = carts
        self.menus = menus
        self.orders = orders
        self.restaurants = restaurants
        self.accounts = accounts

    def checkout(self, *, customer_id: str, cart_id: str, delivery_address_id: str | None = None) -> Order:
        """Check out a cart for the verified customer supplied by the caller."""
        try:
            return self._checkout(customer_id, cart_id, delivery_address_id)
        except (OSError, Timeout, CartStorageError, OrderDataError) as error:
            raise CheckoutPersistenceError("Checkout storage is unavailable. Retry with the same cart and address.") from error

    def _checkout(self, customer_id: str, cart_id: str, delivery_address_id: str | None) -> Order:
        if not customer_id.strip() or not cart_id.strip():
            raise CheckoutConflictError("Customer and cart IDs are required")

        # A stable ID makes retries after a failed cart close reuse the saved order.
        order_key = f"bytebites:checkout:{len(customer_id)}:{customer_id}:{cart_id}"
        order_id = uuid5(NAMESPACE_URL, order_key).hex
        with self.carts.checkout_session(customer_id, cart_id) as session:
            cart = session.cart
            if cart is not None and cart.customer_id != customer_id:
                raise CheckoutCartNotFoundError("Cart not found")

            existing = self.orders.get_by_id(order_id)
            if existing is not None:
                if existing.customer_id != customer_id:
                    raise CheckoutCartNotFoundError("Cart not found")
                saved_address_id = existing.delivery_address.id if existing.delivery_address else None
                if saved_address_id != delivery_address_id:
                    raise CheckoutConflictError("Delivery address differs from the saved order")
                if cart is not None:
                    purchased_items = {item.item_id: item.quantity for item in existing.items}
                    if cart.restaurant_id != existing.restaurant_id or self._quantities(cart) != purchased_items:
                        raise CheckoutConflictError("Cart changed after its order was saved")
                    session.close_cart()
                return existing

            if cart is None:
                raise CheckoutCartNotFoundError("Cart not found")

            order = self._create_order(order_id, cart, delivery_address_id)
            saved = self.orders.save(order)
            session.close_cart()
            return saved

    @staticmethod
    def _quantities(cart: CheckoutCart) -> dict[str, int]:
        quantities = dict(cart.items)
        if (
            not quantities
            or len(quantities) != len(cart.items)
            or any(type(quantity) is not int or quantity <= 0 for quantity in quantities.values())
        ):
            raise CheckoutConflictError("Cart must contain distinct items with positive quantities")
        return quantities

    def _create_order(self, order_id: str, cart: CheckoutCart, delivery_address_id: str | None) -> Order:
        quantities = self._quantities(cart)
        restaurant_id = cart.restaurant_id
        if restaurant_id is None:
            raise CheckoutConflictError("Cart has no restaurant")
        # The menu feature owns the restaurant rules: it raises if the restaurant is missing or inactive
        try:
            menu = self.menus.get_menu(restaurant_id, require_active=True)
        except (MenuRestaurantNotFoundError, MenuRestaurantInactiveError) as error:
            raise CheckoutUnavailableError("Restaurant is unavailable") from error
        except (MenuReadError, ValidationError) as error:
            raise CheckoutUnavailableError("Restaurant menu is invalid") from error
        menu_items = {item.id: item for item in menu.items}
        if menu.restaurant_id != restaurant_id or len(menu_items) != len(menu.items):
            raise CheckoutUnavailableError("Restaurant menu is invalid")

        items = []
        for item_id, quantity in quantities.items():
            item = menu_items.get(item_id)
            if item is None or not item.is_available:
                raise CheckoutUnavailableError(f"Menu item '{item_id}' is unavailable")
            if not item.name.strip():
                raise CheckoutUnavailableError(f"Menu item '{item_id}' has invalid purchase details")
            try:
                unit_price = menu_price_adapter.validate_python(item.price)
                order_item = OrderItem(
                    item_id=item.id,
                    name=item.name,
                    quantity=quantity,
                    unit_price=unit_price,
                    line_total=unit_price * quantity,
                )
            except ValidationError as error:
                raise CheckoutUnavailableError(f"Menu item '{item_id}' has invalid purchase details") from error
            items.append(order_item)
        try:
            restaurant = self.restaurants.get_restaurant_by_id(restaurant_id)
            restaurant_snapshot = OrderRestaurantSnapshot(name=restaurant.name, address=restaurant.address)
        except (RestaurantNotFoundError, ValidationError) as error:
            raise CheckoutUnavailableError("Restaurant is unavailable") from error
        if not restaurant.is_active:
            raise CheckoutUnavailableError("Restaurant is unavailable")

        return Order(
            order_id=order_id,
            customer_id=cart.customer_id,
            restaurant_id=restaurant_id,
            restaurant_snapshot=restaurant_snapshot,
            delivery_address=self._delivery_address(cart.customer_id, delivery_address_id),
            currency=menu.currency,
            items=items,
            total=sum((item.line_total for item in items), Decimal("0")),
        )

    def _delivery_address(self, customer_id: str, delivery_address_id: str | None) -> OrderDeliveryAddressSnapshot | None:
        if delivery_address_id is None:
            return None
        try:
            customer = self.accounts.get_account(customer_id)
        except AccountNotFoundError as error:
            raise CheckoutUnavailableError("Delivery address is unavailable") from error
        if isinstance(customer, CustomerAccount) and customer.is_active:
            for address in customer.delivery_addresses:
                if address.id == delivery_address_id:
                    return OrderDeliveryAddressSnapshot(**address.model_dump())
        raise CheckoutUnavailableError("Delivery address is unavailable")
