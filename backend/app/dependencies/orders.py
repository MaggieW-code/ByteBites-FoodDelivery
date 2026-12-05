from typing import Annotated

from fastapi import Depends

from backend.app.config import get_data_file_path, get_restaurant_data_path
from backend.app.dependencies.accounts import get_account_service
from backend.app.repositories.order_repository import OrderRepository
from backend.app.repositories.restaurant_repository import RestaurantRepository
from backend.app.services.accounts.account_service import AccountService
from backend.app.services.order_service import OrderService
from backend.app.services.report_service import ReportService
from backend.app.services.restaurant_service import RestaurantService


def get_order_repository() -> OrderRepository:
    return OrderRepository(get_data_file_path("ORDERS_PATH", "orders.json"))


def get_order_service(
    orders: Annotated[OrderRepository, Depends(get_order_repository)],
    accounts: Annotated[AccountService, Depends(get_account_service)],
) -> OrderService:
    return OrderService(orders, accounts)


def get_report_service(orders: Annotated[OrderService, Depends(get_order_service)]) -> ReportService:
    return ReportService(orders, RestaurantService(RestaurantRepository(get_restaurant_data_path())))
