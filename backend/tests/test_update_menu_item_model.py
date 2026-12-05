from decimal import Decimal

from pydantic import ValidationError
from pytest import raises

from backend.app.models.menu_model import UpdateMenuItemRequest


def test_update_menu_item_model_all_fields() -> None:
    item = UpdateMenuItemRequest(
        name="Pho",
        category="Noodles",
        price=14.99,
        is_available=False,
    )

    assert item.name == "Pho"
    assert item.category == "Noodles"
    assert item.price == Decimal("14.99")
    assert item.is_available is False

def test_update_menu_item_model_only_price() -> None:
    item = UpdateMenuItemRequest(price=3.99)

    assert item.price == Decimal("3.99")
    assert item.name is None
    assert item.category is None
    assert item.is_available is None

def test_update_menu_item_model_no_fields() -> None:
    item = UpdateMenuItemRequest()

    assert item.model_dump(exclude_none=True) == {}

def test_update_menu_item_model_empty_name() -> None:
    with raises(ValidationError):
        UpdateMenuItemRequest(name="")

def test_update_menu_item_model_empty_category() -> None:
    with raises(ValidationError):
        UpdateMenuItemRequest(category="")

def test_update_menu_item_model_zero_price_is_free_item() -> None:
    assert UpdateMenuItemRequest(price=0).price == Decimal("0")

def test_update_menu_item_model_negative_price() -> None:
    with raises(ValidationError):
        UpdateMenuItemRequest(price=-5.0)

def test_update_menu_item_model_price_as_decimal_string() -> None:
    assert UpdateMenuItemRequest(price="3.99").price == Decimal("3.99")

def test_update_menu_item_model_price_as_non_number_string() -> None:
    with raises(ValidationError):
        UpdateMenuItemRequest(price="cheap")

def test_update_menu_item_model_price_too_many_decimals() -> None:
    with raises(ValidationError):
        UpdateMenuItemRequest(price=3.999)

def test_update_menu_item_model_is_available_as_string() -> None:
    with raises(ValidationError):
        UpdateMenuItemRequest(is_available="False")
