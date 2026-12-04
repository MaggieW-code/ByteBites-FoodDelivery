from uuid import uuid4

from backend.app.models.accounts.account_model import RestaurantAccount
from backend.app.models.restaurant_model import (
    CreateRestaurantRequest,
    Restaurant,
    UpdateRestaurantRequest,
)
from backend.app.repositories.restaurant_repository import RestaurantRepository
from backend.app.services.accounts.account_service import AccountService


class RestaurantNotFoundError(Exception):
    """The requested restaurant does not exist."""


class RestaurantService:
    def __init__(self, repository: RestaurantRepository):
        self.repository = repository

    def get_restaurants(self, cuisine: str | None = None) -> list[Restaurant]:
        data = self.repository.get_all()

        restaurants = [Restaurant(**restaurant) for restaurant in data]
        if cuisine and cuisine.strip():
            selected_cuisine = cuisine.strip().casefold()
            return [restaurant for restaurant in restaurants if restaurant.cuisine.strip().casefold() == selected_cuisine]
        return restaurants

    def get_restaurant_by_id(self, restaurant_id: str) -> Restaurant:
        record = self.repository.get_by_id(restaurant_id)
        if record is None:
            raise RestaurantNotFoundError(f"Restaurant '{restaurant_id}' not found")
        return Restaurant(**record)

    def create_restaurant(self, request: CreateRestaurantRequest) -> Restaurant:
        restaurant = self._new_restaurant(request)
        return Restaurant(**self.repository.create(restaurant.model_dump()))

    def create_owned_restaurant(self, request: CreateRestaurantRequest, owner_id: str, accounts: AccountService) -> Restaurant:
        restaurant = self._new_restaurant(request)
        # Persist the assignment before the restaurant is visible. A failed atomic
        # restaurant write leaves no public restaurant, so remove its unused assignment.
        accounts.set_restaurant_ownership(owner_id, restaurant.id, is_owned=True)
        try:
            saved = self.repository.create(restaurant.model_dump())
        except Exception:
            accounts.set_restaurant_ownership(owner_id, restaurant.id, is_owned=False)
            raise
        return Restaurant(**saved)

    def _new_restaurant(self, request: CreateRestaurantRequest) -> Restaurant:
        existing_ids = {restaurant["id"] for restaurant in self.repository.get_all()}

        restaurant_id = uuid4().hex[:8]

        while restaurant_id in existing_ids:
            restaurant_id = uuid4().hex[:8]

        return Restaurant(
            id=restaurant_id,
            name=request.name,
            cuisine=request.cuisine,
            address=request.address,
            rating=0.0,
            is_active=True,
        )

    def update_restaurant(
        self,
        restaurant_id: str,
        request: UpdateRestaurantRequest,
        *,
        owner: RestaurantAccount | None = None,
    ) -> Restaurant | None:
        if owner is not None and restaurant_id not in owner.owned_restaurant_ids:
            raise RestaurantNotFoundError(f"Restaurant '{restaurant_id}' not found")

        updates = request.model_dump(exclude_unset=True)

        if not updates:
            raise ValueError("At least one field must be provided")

        if any(value is None for value in updates.values()):
            raise ValueError("Restaurant fields cannot be null")

        updated = self.repository.update(
            restaurant_id,
            updates,
        )

        if updated is None:
            return None

        return Restaurant(**updated)
