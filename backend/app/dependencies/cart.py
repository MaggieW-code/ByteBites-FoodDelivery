"""Builds the cart service from `config.py` paths. Tests swap it with `app.dependency_overrides`."""

from typing import Annotated

from fastapi import Depends

from backend.app.config import get_data_file_path
from backend.app.dependencies.menus import MenuServiceDependency
from backend.app.repositories.cart_repository import CartRepository
from backend.app.services.cart_service import CartService


def get_cart_repository() -> CartRepository:
    return CartRepository(get_data_file_path("CARTS_PATH", "carts.json"))


def get_cart_service(
    carts: Annotated[CartRepository, Depends(get_cart_repository)],
    menus: MenuServiceDependency,
) -> CartService:
    return CartService(carts, menus)


CartServiceDependency = Annotated[CartService, Depends(get_cart_service)]
