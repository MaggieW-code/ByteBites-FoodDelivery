from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from backend.app.dependencies.auth import CurrentRestaurantOwner
from backend.app.dependencies.deliveries import get_delivery_service
from backend.app.models.delivery_model import AssignDriverRequest, CreateDeliveryRequest, DeliveryResponse
from backend.app.services.delivery_service import (
    DeliveryConflictError,
    DeliveryNotFoundError,
    DeliveryService,
)
from backend.app.services.order_service import OrderAccessDeniedError

router = APIRouter(
    prefix="/deliveries",
    tags=["deliveries"],
    responses={
        401: {"description": "Authentication required"},
        403: {"description": "Requires an active restaurant owner account"},
        404: {"description": "Delivery or order not visible to the restaurant owner"},
    },
)
Service = Annotated[DeliveryService, Depends(get_delivery_service)]


def run(action):
    """Translate delivery domain errors into HTTP errors."""
    try:
        return action()
    except OrderAccessDeniedError as error:
        raise HTTPException(status.HTTP_403_FORBIDDEN, str(error)) from error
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
def create_delivery(data: CreateDeliveryRequest, service: Service, owner: CurrentRestaurantOwner) -> DeliveryResponse:
    return run(lambda: service.create_delivery(data.order_id, owner_id=owner.id))


@router.get(
    "",
    response_model=list[DeliveryResponse],
    description="List deliveries for orders placed with the signed-in owner's restaurants.",
)
def list_deliveries(service: Service, owner: CurrentRestaurantOwner) -> list[DeliveryResponse]:
    return run(lambda: service.list_deliveries(owner_id=owner.id))


@router.get("/{delivery_id}", response_model=DeliveryResponse, summary="Get a delivery and its current status")
def get_delivery(delivery_id: str, service: Service, owner: CurrentRestaurantOwner) -> DeliveryResponse:
    return run(lambda: service.get_delivery(delivery_id, owner_id=owner.id))


@router.patch(
    "/{delivery_id}/driver",
    response_model=DeliveryResponse,
    summary="Assign or change the driver",
    responses={409: {"description": "The delivery has already gone out"}},
)
def assign_driver(
    delivery_id: str, data: AssignDriverRequest, service: Service, owner: CurrentRestaurantOwner
) -> DeliveryResponse:
    return run(lambda: service.assign_driver(delivery_id, data.driver_id, owner_id=owner.id))


@router.post(
    "/{delivery_id}/start",
    response_model=DeliveryResponse,
    summary="Send the delivery out (order becomes out_for_delivery)",
    responses={409: {"description": "No driver assigned, or the order is not ready"}},
)
def start_delivery(delivery_id: str, service: Service, owner: CurrentRestaurantOwner) -> DeliveryResponse:
    return run(lambda: service.start_delivery(delivery_id, owner_id=owner.id))


@router.post(
    "/{delivery_id}/complete",
    response_model=DeliveryResponse,
    summary="Complete the delivery (order becomes delivered)",
    responses={409: {"description": "The delivery is not out for delivery"}},
)
def complete_delivery(delivery_id: str, service: Service, owner: CurrentRestaurantOwner) -> DeliveryResponse:
    return run(lambda: service.complete_delivery(delivery_id, owner_id=owner.id))
