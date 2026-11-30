from typing import Annotated

from fastapi import Depends

from backend.app.config import get_data_file_path
from backend.app.dependencies.orders import get_order_service
from backend.app.repositories.delivery_repository import DeliveryRepository
from backend.app.services.delivery_service import DeliveryService
from backend.app.services.order_service import OrderService


def get_delivery_repository() -> DeliveryRepository:
    return DeliveryRepository(get_data_file_path("DELIVERIES_PATH", "deliveries.json"))


def get_delivery_service(
    deliveries: Annotated[DeliveryRepository, Depends(get_delivery_repository)],
    orders: Annotated[OrderService, Depends(get_order_service)],
) -> DeliveryService:
    return DeliveryService(deliveries, orders)
