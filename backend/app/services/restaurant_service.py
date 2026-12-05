from backend.app.models.restaurant_model import (
    CreateRestaurantRequest,
    Restaurant,
    UpdateRestaurantRequest,
)
from backend.app.repositories.restaurant_repository import RestaurantRepository
from backend.app.services.accounts.account_service import AccountNotFoundError, AccountService
from backend.app.services.ids import IdGenerator, new_unique_id


class RestaurantNotFoundError(Exception):
    """The requested restaurant does not exist."""


class RestaurantService:
    def __init__(self, repository: RestaurantRepository, accounts: AccountService, *, new_id: IdGenerator = new_unique_id):
        self.repository = repository
        self.accounts = accounts
        self.new_id = new_id

    def get_restaurants(self, cuisine: str | None = None) -> list[Restaurant]:
        restaurants = self.repository.get_all()
        if cuisine and cuisine.strip():
            selected_cuisine = cuisine.strip().casefold()
            return [restaurant for restaurant in restaurants if restaurant.cuisine.strip().casefold() == selected_cuisine]
        return restaurants

    def get_restaurant_by_id(self, restaurant_id: str) -> Restaurant:
        restaurant = self.repository.get_by_id(restaurant_id)
        if restaurant is None:
            raise RestaurantNotFoundError(f"Restaurant '{restaurant_id}' not found")
        return restaurant

    def create_restaurant(self, request: CreateRestaurantRequest, owner_id: str) -> Restaurant:
        restaurant = self._new_restaurant(request)
        # Persist the assignment before the restaurant is visible. A failed atomic
        # restaurant write leaves no public restaurant, so remove its unused assignment.
        self.accounts.set_restaurant_ownership(owner_id, restaurant.id, is_owned=True)
        try:
            return self.repository.create(restaurant)
        except Exception:
            self.accounts.set_restaurant_ownership(owner_id, restaurant.id, is_owned=False)
            raise

    def _new_restaurant(self, request: CreateRestaurantRequest) -> Restaurant:
        existing_ids = {restaurant.id for restaurant in self.repository.get_all()}
        return Restaurant(
            id=self.new_id(existing_ids.__contains__),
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
        owner_id: str,
    ) -> Restaurant:
        """Apply the fields the owner sent. A restaurant the owner doesn't own looks missing."""
        try:
            self.accounts.ensure_owns(owner_id, restaurant_id)
        except AccountNotFoundError as error:
            raise RestaurantNotFoundError(f"Restaurant '{restaurant_id}' not found") from error

        changes = request.model_dump(exclude_unset=True)
        updated = self.repository.update_with(
            restaurant_id, lambda current: Restaurant.model_validate(current.model_dump() | changes)
        )
        # The owner can hold an ID whose restaurant write never landed (see create_restaurant)
        if updated is None:
            raise RestaurantNotFoundError(f"Restaurant '{restaurant_id}' not found")
        return updated
