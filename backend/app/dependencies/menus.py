"""Builds the menu service from `config.py` paths. Tests swap it with `app.dependency_overrides`."""

from typing import Annotated

from fastapi import Depends

from backend.app.config import get_data_file_path
from backend.app.dependencies.accounts import AccountServiceDependency
from backend.app.dependencies.restaurants import RestaurantServiceDependency
from backend.app.repositories.menu_repository import MenuRepository
from backend.app.services.menu_service import MenuService


def get_menu_repository() -> MenuRepository:
    return MenuRepository(get_data_file_path("MENUS_PATH", "menus.json"))


def get_menu_service(
    menus: Annotated[MenuRepository, Depends(get_menu_repository)],
    restaurants: RestaurantServiceDependency,
    accounts: AccountServiceDependency,
) -> MenuService:
    return MenuService(menus, restaurants, accounts)


MenuServiceDependency = Annotated[MenuService, Depends(get_menu_service)]
