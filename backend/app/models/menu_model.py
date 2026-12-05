from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, Field

from backend.app.models.restaurant_model import RestaurantId

# The one place the menu item ID rule lives. Routes reuse it for path parameters.
MenuItemId = Annotated[str, Field(strict=True, min_length=8, max_length=8)]

# Accepted price: a JSON number (14.99) or a decimal string ("14.99"),
# 0 or more (0 = free item), at most 2 decimal places, at most 999999.99.
# Anything else (more decimals, inf/nan, too large, not a number) is rejected with 422,
# so the saved price is always exactly the price that was sent.
Price = Annotated[
    Decimal,
    Field(ge=0, max_digits=8, decimal_places=2, allow_inf_nan=False),
]


class MenuListItem(BaseModel):
    """One item as GET /restaurants/{id}/menu returns it."""

    id: MenuItemId
    name: str = Field(strict=True, min_length=1)
    description: str = Field(default="", strict=True)
    price: Price
    is_available: bool = Field(strict=True)


class StoredMenuItem(MenuListItem):
    """One item as menus.json stores it. Older records have no category."""

    category: str = Field(default="uncategorized", strict=True, min_length=1)


class StoredMenu(BaseModel):
    """One restaurant's menu as menus.json stores it."""

    restaurant_id: RestaurantId
    currency: str = Field(strict=True, min_length=1)
    items: list[StoredMenuItem]


class Menu(BaseModel):
    restaurant_id: RestaurantId
    currency: str
    items: list[MenuListItem]


class CreateMenuItemRequest(BaseModel):
    name: str = Field(strict=True, min_length=1)
    category: str = Field(strict=True, min_length=1)
    price: Price
    is_available: bool = Field(strict=True)
    description: str = Field(default="", strict=True)


# what the app saves and returns
class MenuItem(CreateMenuItemRequest):
    id: MenuItemId
    restaurant_id: RestaurantId


class UpdateMenuItemRequest(BaseModel):
    name: str | None = Field(default=None, strict=True, min_length=1)
    category: str | None = Field(default=None, strict=True, min_length=1)
    price: Price | None = None
    is_available: bool | None = Field(default=None, strict=True)
