from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi import Path as PathParameter

from backend.app.config import get_restaurant_data_path
from backend.app.dependencies.accounts import get_account_service
from backend.app.dependencies.auth import (
    CurrentRestaurantOwner,
    RestaurantOwnerProfile,
    restaurant_manager_responses,
)
from backend.app.models.restaurant_model import (
    CreateRestaurantRequest,
    Restaurant,
    RestaurantId,
    UpdateRestaurantRequest,
)
from backend.app.repositories.restaurant_repository import RestaurantRepository
from backend.app.services.accounts.account_service import AccountNotFoundError, AccountService
from backend.app.services.restaurant_service import RestaurantNotFoundError, RestaurantService

router = APIRouter()

restaurant_repository = RestaurantRepository(get_restaurant_data_path())

restaurant_service = RestaurantService(
    restaurant_repository
)

@router.get(
    "/restaurants", response_model=list[Restaurant],
    description=(
        "List persisted restaurants, optionally filtered by cuisine. Matching is exact, "
        "case-insensitive, and ignores surrounding whitespace. No matches returns an empty list."
    ),
)
def restaurants(
    cuisine: str | None = Query(
        default=None,
        description="Cuisine to match, e.g. Japanese. Omit or leave blank for all cuisines.",
    ),
) -> list[Restaurant]:
    return restaurant_service.get_restaurants(cuisine)


@router.get(
    "/restaurants/{restaurant_id}",
    response_model=Restaurant,
    summary="Get restaurant details",
    description="Retrieve a restaurant by its unique ID.",
    responses={
        404: {"description": "Restaurant not found"}
    },
)
def restaurant_details(
    restaurant_id: Annotated[RestaurantId, PathParameter(description="Restaurant ID, e.g. rest_001")],
) -> Restaurant:
    try:
        return restaurant_service.get_restaurant_by_id(
            restaurant_id
        )

    except RestaurantNotFoundError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error),
        ) from error


@router.post(
    "/restaurants",
    response_model=Restaurant,
    status_code=status.HTTP_201_CREATED,
    description="Create a restaurant and assign it to the signed-in restaurant owner.",
    responses=restaurant_manager_responses,
)
def create_restaurant(
    request: CreateRestaurantRequest,
    owner: CurrentRestaurantOwner,
    accounts: Annotated[AccountService, Depends(get_account_service)],
) -> Restaurant:
    try:
        return restaurant_service.create_owned_restaurant(request, owner.id, accounts)
    except AccountNotFoundError as error:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "An active restaurant owner account is required") from error


@router.patch(
    "/restaurants/{restaurant_id}",
    response_model=Restaurant,
    description="Update a restaurant owned by the signed-in restaurant owner.",
    responses={
        **restaurant_manager_responses,
        400: {"description": "Invalid update"},
        404: {"description": "Restaurant not visible"},
    },
)
def update_restaurant(
    restaurant_id: str,
    request: UpdateRestaurantRequest,
    owner: RestaurantOwnerProfile,
) -> Restaurant:
    try:
        updated = restaurant_service.update_restaurant(
            restaurant_id,
            request,
            owner=owner,
        )
    except RestaurantNotFoundError as error:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Restaurant not found") from error
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        ) from error

    if updated is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurant not found",
        )

    return updated
