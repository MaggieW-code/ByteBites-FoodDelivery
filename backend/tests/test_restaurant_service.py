import json
from unittest.mock import Mock

from pytest import raises

from backend.app.models.accounts.account_model import RestaurantAccount
from backend.app.models.restaurant_model import CreateRestaurantRequest, Restaurant, UpdateRestaurantRequest
from backend.app.repositories.restaurant_repository import RestaurantDataError, RestaurantRepository
from backend.app.services.accounts.account_service import AccountService
from backend.app.services.restaurant_service import RestaurantNotFoundError, RestaurantService
from backend.tests.auth.auth_helpers import accounts_for_owner


def test_validate_get_restaurants_service(tmp_path) -> None:
    test_file = tmp_path / "restaurants.json"

    _restaurants = [
        {
            "id": "rest_001",
            "name": "Burger King",
            "cuisine": "American",
            "rating": 4.5,
            "address": "521 Main Street, Kelowna, BC",
            "is_active": True
        },
        {
            "id": "rest_002",
            "name": "McDonalds",
            "cuisine": "Fast Food",
            "rating": 4.7,
            "address": "123 West Street, Kelowna, BC",
            "is_active": True   
        }

    ]

    test_file.write_text(
        json.dumps(_restaurants),
        encoding="utf-8",
    )

    repository = RestaurantRepository(test_file)
    service = RestaurantService(repository, Mock(spec=AccountService))

    data = service.get_restaurants()

    assert isinstance(data, list)
    assert all(isinstance(item, Restaurant) for item in data)

    assert data[0].id == "rest_001"
    assert data[0].name == "Burger King"
    assert data[1].id == "rest_002"
    assert data[1].name == "McDonalds"

def test_validate_get_restaurants_service_id_fail(tmp_path) -> None:
    test_file = tmp_path / "restaurants.json"

    _restaurants = [
        {
            "id": "rest_01",
            "name": "Burger King",
            "cuisine": "American",
            "rating": 4.5,
            "address": "521 Main Street, Kelowna, BC",
            "is_active": True
        },
        {
            "id": "rest_002",
            "name": "McDonalds",
            "cuisine": "Fast Food",
            "rating": 4.7,
            "address": "123 West Street, Kelowna, BC",
            "is_active": True   
        }

    ]

    test_file.write_text(
        json.dumps(_restaurants),
        encoding="utf-8",
    )

    repository = RestaurantRepository(test_file)
    service = RestaurantService(repository, Mock(spec=AccountService))

    with raises(RestaurantDataError):
        service.get_restaurants()

def test_validate_get_restaurants_service_name_fail(tmp_path) -> None:
    test_file = tmp_path / "restaurants.json"

    _restaurants = [
        {
            "id": "rest_001",
            "name": "",
            "cuisine": "American",
            "rating": 4.5,
            "address": "521 Main Street, Kelowna, BC",
            "is_active": True
        },
        {
            "id": "rest_002",
            "name": "McDonalds",
            "cuisine": "Fast Food",
            "rating": 4.7,
            "address": "123 West Street, Kelowna, BC",
            "is_active": True   
        }

    ]

    test_file.write_text(
        json.dumps(_restaurants),
        encoding="utf-8",
    )

    repository = RestaurantRepository(test_file)
    service = RestaurantService(repository, Mock(spec=AccountService))

    with raises(RestaurantDataError):
        service.get_restaurants()

def test_validate_get_restaurants_service_cuisine_fail(tmp_path) -> None:
    test_file = tmp_path / "restaurants.json"

    _restaurants = [
        {
            "id": "rest_001",
            "name": "Burger King",
            "cuisine": "",
            "rating": 4.5,
            "address": "521 Main Street, Kelowna, BC",
            "is_active": True
        },
        {
            "id": "rest_002",
            "name": "McDonalds",
            "cuisine": "Fast Food",
            "rating": 4.7,
            "address": "123 West Street, Kelowna, BC",
            "is_active": True   
        }

    ]

    test_file.write_text(
        json.dumps(_restaurants),
        encoding="utf-8",
    )

    repository = RestaurantRepository(test_file)
    service = RestaurantService(repository, Mock(spec=AccountService))

    with raises(RestaurantDataError):
        service.get_restaurants()

def test_validate_get_restaurants_service_rating_fail(tmp_path) -> None:
    test_file = tmp_path / "restaurants.json"

    _restaurants = [
        {
            "id": "rest_001",
            "name": "Burger King",
            "cuisine": "American",
            "rating": 6.0,
            "address": "521 Main Street, Kelowna, BC",
            "is_active": True
        },
        {
            "id": "rest_002",
            "name": "McDonalds",
            "cuisine": "Fast Food",
            "rating": 4.7,
            "address": "123 West Street, Kelowna, BC",
            "is_active": True   
        }

    ]

    test_file.write_text(
        json.dumps(_restaurants),
        encoding="utf-8",
    )

    repository = RestaurantRepository(test_file)
    service = RestaurantService(repository, Mock(spec=AccountService))

    with raises(RestaurantDataError):
        service.get_restaurants()

def test_validate_get_restaurants_service_address_fail(tmp_path) -> None:
    test_file = tmp_path / "restaurants.json"

    _restaurants = [
        {
            "id": "rest_001",
            "name": "Burger King",
            "cuisine": "American",
            "rating": 4.5,
            "address": "",
            "is_active": True
        },
        {
            "id": "rest_002",
            "name": "McDonalds",
            "cuisine": "Fast Food",
            "rating": 4.7,
            "address": "123 West Street, Kelowna, BC",
            "is_active": True   
        }

    ]

    test_file.write_text(
        json.dumps(_restaurants),
        encoding="utf-8",
    )

    repository = RestaurantRepository(test_file)
    service = RestaurantService(repository, Mock(spec=AccountService))

    with raises(RestaurantDataError):
        service.get_restaurants()

def test_validate_get_restaurants_service_is_active_fail(tmp_path) -> None:
    test_file = tmp_path / "restaurants.json"

    _restaurants = [
        {
            "id": "rest_001",
            "name": "Burger King",
            "cuisine": "American",
            "rating": 4.5,
            "address": "521 Main Street, Kelowna, BC",
            "is_active": "True"
        },
        {
            "id": "rest_002",
            "name": "McDonalds",
            "cuisine": "Fast Food",
            "rating": 4.7,
            "address": "123 West Street, Kelowna, BC",
            "is_active": True   
        }

    ]

    test_file.write_text(
        json.dumps(_restaurants),
        encoding="utf-8",
    )

    repository = RestaurantRepository(test_file)
    service = RestaurantService(repository, Mock(spec=AccountService))

    with raises(RestaurantDataError):
        service.get_restaurants()

OWNER = RestaurantAccount(
    id="ownr_001",
    full_name="Omar Owner",
    email="omar@example.com",
    phone="+12505550100",
    is_active=True,
    owned_restaurant_ids=["rest_001"],
)
RESTAURANT = {
    "id": "rest_001",
    "name": "Cafe",
    "cuisine": "Canadian",
    "rating": 4.0,
    "address": "1 Main St",
    "is_active": True,
}


def _owner_service(tmp_path, **kwargs) -> tuple[RestaurantService, Mock]:
    test_file = tmp_path / "restaurants.json"
    test_file.write_text(json.dumps([RESTAURANT]), encoding="utf-8")
    accounts = accounts_for_owner(OWNER)
    return RestaurantService(RestaurantRepository(test_file), accounts, **kwargs), accounts


def test_create_restaurant_uses_the_injected_id_and_assigns_the_owner(tmp_path) -> None:
    service, accounts = _owner_service(tmp_path, new_id=lambda is_taken: "rest_002")

    created = service.create_restaurant(CreateRestaurantRequest(name="Deli", cuisine="Jewish", address="2 Main St"), OWNER.id)

    assert created.id == "rest_002"
    accounts.set_restaurant_ownership.assert_called_once_with(OWNER.id, "rest_002", is_owned=True)


def test_update_restaurant_rejects_a_restaurant_the_owner_does_not_own(tmp_path) -> None:
    service, _ = _owner_service(tmp_path)

    with raises(RestaurantNotFoundError):
        service.update_restaurant("rest_009", UpdateRestaurantRequest(name="Mine now"), owner_id=OWNER.id)

    assert service.get_restaurant_by_id("rest_001").name == "Cafe"


def test_update_restaurant_changes_only_the_sent_fields(tmp_path) -> None:
    service, _ = _owner_service(tmp_path)

    updated = service.update_restaurant("rest_001", UpdateRestaurantRequest(address="9 New St"), owner_id=OWNER.id)

    assert updated == Restaurant(**{**RESTAURANT, "address": "9 New St"})
    assert service.get_restaurant_by_id("rest_001") == updated


def test_update_restaurant_owned_but_never_stored_is_not_found(tmp_path) -> None:
    # create_restaurant assigns ownership before writing, so an owner can hold an ID with no record
    test_file = tmp_path / "restaurants.json"
    test_file.write_text(json.dumps([RESTAURANT]), encoding="utf-8")
    owner = OWNER.model_copy(update={"owned_restaurant_ids": ["rest_001", "rest_404"]})
    service = RestaurantService(RestaurantRepository(test_file), accounts_for_owner(owner))

    with raises(RestaurantNotFoundError):
        service.update_restaurant("rest_404", UpdateRestaurantRequest(name="Ghost"), owner_id=owner.id)
