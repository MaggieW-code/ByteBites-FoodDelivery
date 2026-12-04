import json
from pathlib import Path

from filelock import FileLock

from backend.app.repositories.json_list_store import JsonListStore


class RestaurantDataError(Exception):
    pass


class RestaurantDataMalformedError(Exception):
    pass


class RestaurantDataNotFoundError(Exception):
    pass


class RestaurantRepository:
    def __init__(self, data_path: Path):
        self.data_path = data_path
        self.store = JsonListStore(data_path)

    def get_all(self) -> list[dict]:
        """
        Open provided path as file and load json expected contents.

        ### Raises:
        FileNotFoundError \n
        JSONDecodeError   \n
        Data not being a list after instantiation.  \n
        """
        try:
            with self.data_path.open("r", encoding="utf-8") as file:
                data = json.load(file)
        except FileNotFoundError as e:
            raise RestaurantDataNotFoundError(f"Restuarant Data Not Found: {self.data_path}") from e
        except json.JSONDecodeError as e:
            raise RestaurantDataMalformedError(f"Restaurant data is malformed: {self.data_path}") from e

        if not isinstance(data, list):
            raise RestaurantDataError("Restaurant Persistance Must Contain a List")

        return data

    def get_by_id(self, restaurant_id: str) -> dict | None:
        """Return a restaurant by ID, or None if not found."""

        restaurants = self.get_all()

        for restaurant in restaurants:
            if restaurant["id"] == restaurant_id:
                return restaurant

        return None

    def create(self, restaurant: dict) -> dict:
        with self._lock():
            restaurants = self.get_all()
            if any(existing["id"] == restaurant["id"] for existing in restaurants):
                raise RestaurantDataError("Restaurant ID is already in use")
            restaurants.append(restaurant)
            self.store.save(restaurants)
        return restaurant

    def update(self, restaurant_id: str, updates: dict) -> dict | None:
        with self._lock():
            restaurants = self.get_all()
            for restaurant in restaurants:
                if restaurant["id"] == restaurant_id:
                    restaurant.update({key: value for key, value in updates.items() if key in {"name", "cuisine", "address"}})
                    self.store.save(restaurants)
                    return restaurant
        return None

    def _lock(self) -> FileLock:
        path = self.data_path.resolve()
        return FileLock(path.with_name(path.name + ".lock"), timeout=10)
