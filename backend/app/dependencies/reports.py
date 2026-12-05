"""Builds the report service from the order and restaurant providers. Tests swap it with `app.dependency_overrides`."""

from typing import Annotated

from fastapi import Depends

from backend.app.dependencies.orders import get_order_service
from backend.app.dependencies.restaurants import RestaurantServiceDependency
from backend.app.services.order_service import OrderService
from backend.app.services.report_service import ReportService


def get_report_service(
    orders: Annotated[OrderService, Depends(get_order_service)],
    restaurants: RestaurantServiceDependency,
) -> ReportService:
    return ReportService(orders, restaurants)


ReportServiceDependency = Annotated[ReportService, Depends(get_report_service)]
