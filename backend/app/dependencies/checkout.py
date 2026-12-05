"""Builds the checkout service from the cart, menu, order and account providers."""

from typing import Annotated

from fastapi import Depends

from backend.app.dependencies.accounts import AccountServiceDependency
from backend.app.dependencies.cart import CartServiceDependency
from backend.app.dependencies.menus import MenuServiceDependency
from backend.app.dependencies.orders import get_order_repository
from backend.app.repositories.order_repository import OrderRepository
from backend.app.services.checkout_service import CheckoutService


def get_checkout_service(
    carts: CartServiceDependency,
    menus: MenuServiceDependency,
    orders: Annotated[OrderRepository, Depends(get_order_repository)],
    accounts: AccountServiceDependency,
) -> CheckoutService:
    return CheckoutService(carts, menus, orders, accounts)


CheckoutServiceDependency = Annotated[CheckoutService, Depends(get_checkout_service)]
