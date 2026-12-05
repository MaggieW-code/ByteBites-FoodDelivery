from collections.abc import Callable
from pathlib import Path

from pydantic import TypeAdapter, ValidationError

from backend.app.models.restaurant_model import Restaurant
from backend.app.repositories.json_list_store import DataFileMalformedError, DataFileMissingError, JsonListStore

restaurants_adapter = TypeAdapter(list[Restaurant])


class RestaurantDataError(Exception):
    """restaurants.json holds a record that isn't a valid restaurant, or a write conflicts with stored data."""


class RestaurantDataMalformedError(Exception):
    """restaurants.json isn't a JSON list."""


class RestaurantDataNotFoundError(Exception):
    """restaurants.json doesn't exist."""


class RestaurantRepository:
    def __init__(self, data_path: Path):
        self.data_path = data_path
        self.store = JsonListStore(data_path)

    def get_all(self) -> list[Restaurant]:
        try:
            return restaurants_adapter.validate_python(self.store.load())
        except DataFileMissingError as error:
            raise RestaurantDataNotFoundError(f"Restaurant data not found: {self.data_path}") from error
        except DataFileMalformedError as error:
            raise RestaurantDataMalformedError(f"Restaurant data is malformed: {self.data_path}") from error
        except ValidationError as error:
            raise RestaurantDataError(f"Invalid restaurant record in {self.data_path}") from error

    def get_by_id(self, restaurant_id: str) -> Restaurant | None:
        return next((restaurant for restaurant in self.get_all() if restaurant.id == restaurant_id), None)

    def create(self, restaurant: Restaurant) -> Restaurant:
        with self.store.lock():
            restaurants = self.get_all()
            if any(existing.id == restaurant.id for existing in restaurants):
                raise RestaurantDataError("Restaurant ID is already in use")
            restaurants.append(restaurant)
            self._save(restaurants)
        return restaurant

    def update_with(self, restaurant_id: str, change: Callable[[Restaurant], Restaurant]) -> Restaurant | None:
        """Read, `change`, and write one restaurant under the file lock. None when no restaurant has that ID.

        If `change` raises, nothing is saved.
        """
        with self.store.lock():
            restaurants = self.get_all()
            for index, existing in enumerate(restaurants):
                if existing.id == restaurant_id:
                    restaurants[index] = change(existing)
                    self._save(restaurants)
                    return restaurants[index]
        return None

    def _save(self, restaurants: list[Restaurant]) -> None:
        self.store.save(restaurants_adapter.dump_python(restaurants, mode="json"))
