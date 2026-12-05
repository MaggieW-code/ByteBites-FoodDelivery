from typing import Annotated

from fastapi import APIRouter, HTTPException
from fastapi import Path as PathParameter

from backend.app.dependencies.auth import CurrentRestaurantOwner, auth_responses
from backend.app.dependencies.menus import MenuServiceDependency
from backend.app.models.menu_model import CreateMenuItemRequest, Menu, MenuItem, MenuItemId, UpdateMenuItemRequest
from backend.app.models.restaurant_model import RestaurantId
from backend.app.services.menu_service import (
    MenuItemNotFoundError,
    MenuReadError,
    MenuRestaurantNotFoundError,
)

router = APIRouter()

# Use Annotated[...] so the ID rule from the model is applied to the path.
# (Writing `restaurant_id: RestaurantId = PathParameter(...)` would silently drop the rule.)
RestaurantIdPath = Annotated[RestaurantId, PathParameter(description="Restaurant ID, for example rest_001")]
MenuItemIdPath = Annotated[MenuItemId, PathParameter(description="Menu item ID, for example item_001")]


@router.get(
    "/restaurants/{restaurant_id}/menu",
    response_model=Menu,
    description=(
        "Retrieve a restaurant's persisted menu and items. Existing restaurants without items "
        "return an empty menu. Prices are decimal strings in the menu currency."
    ),
    responses={
        404: {"description": "Restaurant not found"},
        500: {"description": "Menu or restaurant data could not be read"},
    },
)
def restaurant_menu(
    restaurant_id: RestaurantIdPath,
    menu_service: MenuServiceDependency,
) -> Menu:
    try:
        return menu_service.get_menu(restaurant_id)
    except MenuRestaurantNotFoundError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except MenuReadError as error:
        raise HTTPException(status_code=500, detail="Unable to read menu data") from error


@router.post(
    "/restaurants/{restaurant_id}/menu",
    response_model=MenuItem,
    status_code=201,
    description="Add a menu item as a restaurant manager.",
    responses=auth_responses("restaurant_owner") | {404: {"description": "Restaurant not found"}},
)
def add_menu(
    data: CreateMenuItemRequest,
    restaurant_id: RestaurantIdPath,
    owner: CurrentRestaurantOwner,
    menu_service: MenuServiceDependency,
) -> MenuItem:
    try:
        return menu_service.add_menu(restaurant_id, data, owner_id=owner.id)
    except MenuRestaurantNotFoundError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error


@router.patch(
    "/restaurants/{restaurant_id}/menu/{menu_item_id}",
    response_model=MenuItem,
    description="Update a menu item as a restaurant manager.",
    responses=auth_responses("restaurant_owner") | {404: {"description": "Menu item not found"}},
)
def update_menu(
    restaurant_id: RestaurantIdPath,
    menu_item_id: MenuItemIdPath,
    data: UpdateMenuItemRequest,
    owner: CurrentRestaurantOwner,
    menu_service: MenuServiceDependency,
) -> MenuItem:
    try:
        return menu_service.update_menu(restaurant_id, menu_item_id, data, owner_id=owner.id)
    except (MenuItemNotFoundError, MenuRestaurantNotFoundError) as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
