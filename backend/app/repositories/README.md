# repositories

## Purpose

The only layer that reads or writes `data/`. Each repository hides one JSON file behind
plain methods, so services never see file paths or the file format.

## Contents

| File | File it owns | Methods | Errors it raises |
|---|---|---|---|
| `restaurant_repository.py` | `restaurants.json` | `get_all`, `get_by_id`, `create`, `update` | `RestaurantDataNotFoundError`, `RestaurantDataMalformedError`, `RestaurantDataError` |
| `menu_repository.py` | `menus.json` | `get_all`, `get_by_restaurant_id`, `find_item`, `add`, `update` | `MenuDataNotFoundError`, `MenuDataMalformedError`, `MenuDataError` |
| `cart_repository.py` | `carts.json` (created on first write) | `get_all`, `get_by_id`, `get_active_by_customer_id`, `create`, `update` | `CartDataError`, `CartDataMalformedError` |
| `order_repository.py` | `orders.json` (created on first write) | `get_all`, `get_by_id`, `get_by_customer_id`, `save`, `update` (only if the stored status still matches `expected_status`). Reads map the legacy status `created` to `placed` | `OrderDataError`, `OrderDataMalformedError`, `DuplicateOrderError`, `OrderNotStoredError`, `StaleOrderError` |
| `delivery_repository.py` | `deliveries.json` (created on first write) | `get_all`, `get_by_id`, `get_by_order_id`, `create` (one per order), `update` | `DeliveryDataError`, `DuplicateDeliveryError`, `DeliveryNotStoredError` |
| `accounts/account_repository.py` | `accounts.json` | `get_by_id`, `get_by_email` (exact match; callers pass the email already normalised by `Email` or `LoginEmail`), `add`, `update`, `update_with(account_id, change)` (load, apply `change`, save, all under the file lock; saves nothing if `change` raises) | `DataFileMissingError`, `DataFileMalformedError` |
| `accounts/session_repository.py` | `sessions.json` (runtime data; a missing file means no sessions) | `get_by_token_hash`, `add`, `delete_by_token_hash`, `delete_by_account_id` (signs an account out everywhere; returns how many were removed) | `DataFileMalformedError` |
| `json_list_store.py` | none (helper) | `JsonListStore.load`, `save` (writes a temporary file, then replaces the real one) | `DataFileError` → `DataFileMissingError`, `DataFileMalformedError` |

The three restaurant and menu errors mean: the file is missing, the file isn't valid JSON, the
top level isn't a list. The account and session repositories use `JsonListStore`, where a bad
record also counts as malformed.

## How it connects

- Called by `services/`. `MenuService` uses both repositories (it checks the restaurant
  exists before returning a menu).
- Takes its file path in the constructor (`Repository(data_path)`), so tests pass a
  `tmp_path` file.
- Writes load the whole file, change the list in memory, and write the whole file back.

## Conventions

- One repository per data file. No HTTP errors, no business rules.
- Return Pydantic models from `models/`, validated on load; accept models on save.
- Raise the repository's own data errors on storage failures; return `None` when a lookup
  finds nothing, and let the service decide what "not found" means.
- Not yet true: reads return raw `dict`s, `update` in `restaurant_repository.py`
  decides which fields may change, and `menu_repository.py` `get_by_restaurant_id` skips
  `get_all`'s error handling.

The cart checkout session holds the cart file lock through order persistence. Normal cart mutations acquire the same lock.

Cart and order repositories use `JsonListStore.save` to replace their JSON files
atomically. The order repository syncs its temporary file before replacement.
Each repository owns its validation and locking.
