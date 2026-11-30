from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from backend.app.dependencies.auth import require_role
from backend.app.dependencies.deliveries import get_delivery_service
from backend.app.models.delivery_model import AssignDriverRequest, CreateDeliveryRequest, DeliveryResponse
from backend.app.services.delivery_service import (
    DeliveryConflictError,
    DeliveryNotFoundError,
    DeliveryService,
)

# Who manages deliveries. Swap in the delivery-manager role here once Role D adds it.
DELIVERY_STAFF_ROLES = ("admin",)

router = APIRouter(
    prefix="/deliveries",
    tags=["deliveries"],
    dependencies=[Depends(require_role(*DELIVERY_STAFF_ROLES))],
    responses={
        401: {"description": "Authentication required"},
        403: {"description": "Requires a delivery staff role"},
        404: {"description": "Delivery or order not found"},
    },
)
Service = Annotated[DeliveryService, Depends(get_delivery_service)]


def run(action):
    """Translate delivery domain errors into HTTP errors."""
    try:
        return action()
    except DeliveryNotFoundError as error:
        raise HTTPException(status.HTTP_404_NOT_FOUND, str(error)) from error
    except DeliveryConflictError as error:
        raise HTTPException(status.HTTP_409_CONFLICT, str(error)) from error


@router.post(
    "",
    response_model=DeliveryResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create the delivery for a ready order",
    responses={409: {"description": "The order is not ready, or already has a delivery"}},
)
def create_delivery(data: CreateDeliveryRequest, service: Service) -> DeliveryResponse:
    return run(lambda: service.create_delivery(data.order_id))


@router.get("/{delivery_id}", response_model=DeliveryResponse, summary="Get a delivery and its current status")
def get_delivery(delivery_id: str, service: Service) -> DeliveryResponse:
    return run(lambda: service.get_delivery(delivery_id))


@router.patch(
    "/{delivery_id}/driver",
    response_model=DeliveryResponse,
    summary="Assign or change the driver",
    responses={409: {"description": "The delivery has already gone out"}},
)
def assign_driver(delivery_id: str, data: AssignDriverRequest, service: Service) -> DeliveryResponse:
    return run(lambda: service.assign_driver(delivery_id, data.driver_id))


@router.post(
    "/{delivery_id}/start",
    response_model=DeliveryResponse,
    summary="Send the delivery out (order becomes out_for_delivery)",
    responses={409: {"description": "No driver assigned, or the order is not ready"}},
)
def start_delivery(delivery_id: str, service: Service) -> DeliveryResponse:
    return run(lambda: service.start_delivery(delivery_id))


@router.post(
    "/{delivery_id}/complete",
    response_model=DeliveryResponse,
    summary="Complete the delivery (order becomes delivered)",
    responses={409: {"description": "The delivery is not out for delivery"}},
)
def complete_delivery(delivery_id: str, service: Service) -> DeliveryResponse:
    return run(lambda: service.complete_delivery(delivery_id))
