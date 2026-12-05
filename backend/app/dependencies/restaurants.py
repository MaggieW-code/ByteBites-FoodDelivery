"""Builds the restaurant service from `config.py` paths. Tests swap it with `app.dependency_overrides`."""

from typing import Annotated

from fastapi import Depends

from backend.app.config import get_restaurant_data_path
from backend.app.dependencies.accounts import AccountServiceDependency
from backend.app.repositories.restaurant_repository import RestaurantRepository
from backend.app.services.restaurant_service import RestaurantService


def get_restaurant_repository() -> RestaurantRepository:
    return RestaurantRepository(get_restaurant_data_path())


def get_restaurant_service(
    restaurants: Annotated[RestaurantRepository, Depends(get_restaurant_repository)],
    accounts: AccountServiceDependency,
) -> RestaurantService:
    return RestaurantService(restaurants, accounts)


RestaurantServiceDependency = Annotated[RestaurantService, Depends(get_restaurant_service)]
