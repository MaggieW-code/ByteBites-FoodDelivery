from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException

from backend.app.dependencies.auth import require_role
from backend.app.dependencies.orders import get_order_service
from backend.app.models.accounts.auth_model import AuthenticatedAccount
from backend.app.models.order_model import Order, OrderStatus, OrderStatusUpdateRequest
from backend.app.routes.auth_dependencies import CurrentCustomer
from backend.app.services.order_service import (
    InvalidOrderTransitionError,
    OrderAccessDeniedError,
    OrderNotFoundError,
    OrderService,
)

router = APIRouter(tags=["orders"])
Service = Annotated[OrderService, Depends(get_order_service)]

# Who runs the kitchen steps. OrderService further limits owners to orders from restaurants they own.
KITCHEN_ROLES = ("restaurant_owner", "admin")


@router.get(
    "/orders",
    response_model=list[Order],
    description="List staff orders, optionally filtered by status. Owners see orders for their own restaurants.",
    responses={
        401: {"description": "Authentication required"},
        403: {"description": "Requires a restaurant owner or administrator account"},
    },
)
def list_staff_orders(
    staff: Annotated[AuthenticatedAccount, Depends(require_role(*KITCHEN_ROLES))],
    service: Service,
    status: OrderStatus | None = None,
) -> list[Order]:
    try:
        return service.list_staff_orders(requester_id=staff.id, requester_role=staff.role, status=status)
    except OrderAccessDeniedError as error:
        raise HTTPException(status_code=403, detail=str(error)) from error


@router.get(
    "/orders/{order_id}",
    response_model=Order,
    summary="Get an order placed by the signed-in customer",
    responses={
        401: {"description": "Customer authentication required"},
        403: {"description": "An active customer account is required"},
        404: {"description": "No order with that ID is visible to the customer"},
    },
)
def get_order(order_id: str, customer: CurrentCustomer, service: Service) -> Order:
    try:
        return service.get_order(order_id, requester_id=customer.customer_id)
    except OrderNotFoundError as error:
        raise HTTPException(status_code=404, detail="Order not found") from error


@router.get(
    "/customers/{customer_id}/orders",
    response_model=list[Order],
    summary="List the signed-in customer's orders",
    description="Returns purchase-time order details. An empty history returns an empty list.",
    responses={
        401: {"description": "Customer authentication required"},
        403: {"description": "Access to the requested customer history is forbidden"},
    },
)
def get_customer_orders(customer_id: str, customer: CurrentCustomer, service: Service) -> list[Order]:
    try:
        return service.get_customer_orders(customer_id, requester_id=customer.customer_id)
    except OrderAccessDeniedError as error:
        raise HTTPException(status_code=403, detail="Order history access denied") from error


@router.patch(
    "/orders/{order_id}/status",
    response_model=Order,
    summary="Move an order to its next kitchen step",
    description=(
        "Restaurant staff move an order `placed → preparing → ready`. Delivery steps change only "
        "through `/deliveries`, and cancelling uses `POST /orders/{order_id}/cancel`."
    ),
    responses={
        401: {"description": "Authentication required"},
        403: {"description": "Requires role: restaurant_owner or admin"},
        404: {"description": "No order with that ID is visible to the caller (owners see only their restaurants)"},
        409: {"description": "The order cannot move to that status from its current one"},
    },
)
def update_order_status(
    order_id: str,
    data: OrderStatusUpdateRequest,
    staff: Annotated[AuthenticatedAccount, Depends(require_role(*KITCHEN_ROLES))],
    service: Service,
) -> Order:
    try:
        return service.update_kitchen_status(order_id, data.status, requester_id=staff.id, requester_role=staff.role)
    except OrderNotFoundError as error:
        raise HTTPException(status_code=404, detail="Order not found") from error
    except InvalidOrderTransitionError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


@router.post(
    "/orders/{order_id}/cancel",
    response_model=Order,
    summary="Cancel an order",
    description=(
        "Customers can cancel their own orders while `placed`. Restaurant owners can cancel orders "
        "from restaurants they own, and admins any order, while `placed` or `preparing`. "
        "Orders that are ready or later cannot be cancelled."
    ),
    responses={
        401: {"description": "Authentication required"},
        403: {"description": "Requires role: customer, restaurant_owner or admin"},
        404: {"description": "No order with that ID is visible to the caller"},
        409: {"description": "The order can no longer be cancelled"},
    },
)
def cancel_order(
    order_id: str,
    account: Annotated[AuthenticatedAccount, Depends(require_role("customer", *KITCHEN_ROLES))],
    service: Service,
) -> Order:
    try:
        return service.cancel_order(order_id, requester_id=account.id, requester_role=account.role)
    except OrderNotFoundError as error:
        raise HTTPException(status_code=404, detail="Order not found") from error
    except InvalidOrderTransitionError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
