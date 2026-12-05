from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status
from fastapi import Path as PathParameter

from backend.app.dependencies.auth import CurrentRestaurantOwner, auth_responses
from backend.app.dependencies.restaurants import RestaurantServiceDependency
from backend.app.models.restaurant_model import (
    CreateRestaurantRequest,
    Restaurant,
    RestaurantId,
    UpdateRestaurantRequest,
)
from backend.app.services.accounts.account_service import AccountNotFoundError
from backend.app.services.restaurant_service import RestaurantNotFoundError

router = APIRouter()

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
    *,
    restaurant_service: RestaurantServiceDependency,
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
    restaurant_service: RestaurantServiceDependency,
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
    responses=auth_responses("restaurant_owner"),
)
def create_restaurant(
    request: CreateRestaurantRequest,
    owner: CurrentRestaurantOwner,
    restaurant_service: RestaurantServiceDependency,
) -> Restaurant:
    try:
        return restaurant_service.create_restaurant(request, owner.id)
    except AccountNotFoundError as error:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "An active restaurant owner account is required") from error


@router.patch(
    "/restaurants/{restaurant_id}",
    response_model=Restaurant,
    description="Update a restaurant owned by the signed-in restaurant owner.",
    responses=auth_responses("restaurant_owner")
    | {400: {"description": "Invalid update"}, 404: {"description": "Restaurant not visible"}},
)
def update_restaurant(
    restaurant_id: str,
    request: UpdateRestaurantRequest,
    owner: CurrentRestaurantOwner,
    restaurant_service: RestaurantServiceDependency,
) -> Restaurant:
    try:
        updated = restaurant_service.update_restaurant(
            restaurant_id,
            request,
            owner_id=owner.id,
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
