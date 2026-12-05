from typing import Annotated

from fastapi import Depends

from backend.app.config import get_data_file_path
from backend.app.dependencies.accounts import get_account_service
from backend.app.dependencies.menus import get_menu_service
from backend.app.dependencies.orders import get_order_repository
from backend.app.repositories.cart_repository import CartRepository
from backend.app.repositories.order_repository import OrderRepository
from backend.app.services.accounts.account_service import AccountService
from backend.app.services.cart_service import CartService
from backend.app.services.checkout_service import CheckoutService
from backend.app.services.menu_service import MenuService


def get_cart_service(menus: Annotated[MenuService, Depends(get_menu_service)]) -> CartService:
    return CartService(CartRepository(get_data_file_path("CARTS_PATH", "carts.json")), menus)


def get_checkout_service(
    carts: Annotated[CartService, Depends(get_cart_service)],
    menus: Annotated[MenuService, Depends(get_menu_service)],
    orders: Annotated[OrderRepository, Depends(get_order_repository)],
    accounts: Annotated[AccountService, Depends(get_account_service)],
) -> CheckoutService:
    return CheckoutService(carts, menus, orders, accounts)
