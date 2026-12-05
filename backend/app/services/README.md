# services

## Purpose

Business logic: rules, validation that depends on stored data, ID generation, defaults, and
workflow. Services can be tested without HTTP or real files.

## Contents

| File | Methods | Domain errors |
|---|---|---|
| `restaurant_service.py` | `get_restaurants(cuisine)` (case-insensitive filter), `get_restaurant_by_id`, `create_restaurant(request, owner_id)` (new 8-char ID, `rating=0.0`, `is_active=True`; assigns it to the owner first and removes the assignment if the write fails), `update_restaurant(..., owner_id=)` (owner's restaurants only). Takes a `RestaurantRepository` and an `AccountService`; injected: `new_id` | `RestaurantNotFoundError` (also for a restaurant the owner doesn't own) |
| `menu_service.py` | `get_menu` (empty CAD menu if none stored), `add_menu(..., owner_id=)` (new 8-char ID, unique across all menus), `update_menu(..., owner_id=)`; writes are for the owner's restaurants only. Takes a `MenuRepository`, a `RestaurantService` and an `AccountService`; injected: `new_id` | `MenuRestaurantNotFoundError` (also for a restaurant the owner doesn't own), `MenuItemNotFoundError` |
| `cart_service.py` | `get_or_create_cart`, `get_active_cart` (read-only; `CartNotFoundError` if none), add items, set quantities, remove items, clear the cart, and calculate totals using current menu prices. Inputs are checked with the request models' own types (`Identifier`, `EightCharID`, `PositiveQuantity`). A line whose item is missing, turned off or unreadable goes in `unavailable_item_ids` and stays out of the totals; checkout refuses the cart until it is removed. Takes a `CartRepository` and a `MenuService`; injected: `new_id` | `CartServiceError` subclasses for validation, missing or unavailable items, restaurant mismatch, and storage failures |
| `accounts/auth_service.py` | `sign_in` (new random token, stores only its SHA-256, expires after `token_lifetime`; an unknown email is checked against a dummy hash so it takes as long as a wrong password), `resolve_token` → `AuthenticatedAccount`, `sign_out`. Injected: `clock` and `password_hasher` | `InvalidCredentialsError` (same message for unknown email and wrong password), `AccountDeactivatedError`, `InvalidTokenError`, `SessionExpiredError`, all subclasses of `AuthError` |
| `accounts/account_service.py` | `register_account` (rejects a used email, picks a free 8-char ID, then builds the account with `AccountFactory`; default role `customer`), `get_account`, `update_customer` (customers only; changes only the fields sent, 409-style error if the new email belongs to another account, validates the merged record before saving), `add_address` (new ID unique within the customer), `update_address`, `remove_address`, `deactivate_account` (marks the account inactive and deletes all its sessions, so its tokens get 401 at once), `get_restaurant_owner`, `ensure_owns(owner_id, restaurant_id)` (raises unless an active owner owns it; callers turn it into their own not-found error), `set_restaurant_ownership` (owners only; an inactive owner can't gain a restaurant; no duplicates; applied with `update_with` under the file lock), `get_delivery_address` (for checkout). Takes an `AccountRepository` and a `SessionRepository`; injected: `account_factory` and `new_id` (an `IdGenerator`). Returns public accounts (`to_public` excludes `password_hash` explicitly) | `EmailAlreadyRegisteredError`, `AccountNotFoundError` (also for a non-customer on customer-only methods), `DeliveryAddressNotFoundError`, subclasses of `AccountError` |
| `accounts/account_factory.py` | `AccountFactory.create(request, role, account_id=...)`: builds the stored account through `stored_account_adapter` (the `role` picks the class), hashed password, `is_active=True`, role defaults (e.g. no delivery addresses). Injected: `password_hasher` | Pydantic `ValidationError` for an unknown role |
| `accounts/password_hashing.py` | `hash_password`, `verify_password` (scrypt, random salt, constant-time compare); `PasswordHasher` (a `Protocol`: `hash`, `verify`) and `ScryptPasswordHasher` / `SCRYPT_HASHER`, the default the account services receive | `MalformedPasswordHashError` |
| `ids.py` | `new_unique_id(is_taken)`: a random 8-character ID that `is_taken` says is free; `IdGenerator`, its type, for services that receive one | none |

## How it connects

- Called by `routes/`, which translate domain errors into HTTP status codes.
- Call `repositories/` for storage and receive repositories in the constructor, so tests
  pass repositories pointed at `tmp_path` files. Other collaborators (clock, password hasher,
  ID generator, account factory) are constructor parameters with a production default, so tests
  pass fakes instead of patching modules.
- Take request models from `models/` and return stored models.
- Cross-feature access goes through the other feature's service: `MenuService` asks
  `RestaurantService` whether a restaurant exists; restaurant and menu writes check ownership with `AccountService.ensure_owns`;
  `OrderService` loads the owner with `get_restaurant_owner` (see below). The one exception:
  `CheckoutService` saves orders through `OrderRepository`.

## Conventions

- Raise a named domain error for every business failure (`<Noun>NotFoundError`,
  `<Noun>ValidationError`); never `HTTPException`, never a bare `ValueError`.
- Return models, not `dict`s. "Not found" is an exception, not a `None` return.
- Business defaults and rules (ID format, starting rating, default currency, which fields are
  editable) live here or on the models, nowhere else.
- No file paths, no `open`, no `json`.
- Not yet true: services convert repository dicts with `Model(**record)`;
  `update_restaurant` raises `ValueError` and returns `None` for not-found.

CheckoutService gets current menu prices and validated restaurant details from
`MenuService.get_checkout_menu`. The active-status check and order snapshot use
the same restaurant record. Checkout saves the order before closing the cart.

OrderService defines valid transitions in `ALLOWED_ORDER_TRANSITIONS`.
Admins can manage any order, restaurant owners can manage orders for restaurants
they own, and customers can cancel their own `placed` orders. One rule, `_staff_scope`,
decides which restaurants a staff member manages (`None` = every restaurant, for admins);
`list_staff_orders` filters by it and the single-order staff methods check against it.
Invalid transitions raise `InvalidOrderTransitionError`, and orders outside the
requester's scope raise `OrderNotFoundError`. Writes check the expected status under the file lock.
`change_status` is for internal callers such as DeliveryService.

`report_service.py` calculates revenue, item rankings, and status counts using one set of order snapshots from `OrderService.get_order_snapshots`, and restaurant names from `RestaurantService.get_restaurants`. The newest order's snapshot names a restaurant or item (`_keep_newest`); orders saved without a timezone count as UTC (`_as_utc`).

DeliveryService (injected: `clock`, `new_id`) creates at most one delivery per `ready` order and requires a
driver before moving the order to `out_for_delivery`. Completion moves the order
to `delivered`. DeliveryService updates order status through OrderService and
derives delivery status from the order.
