# routes

## Purpose

The HTTP layer. Each route parses the request, calls one service method, and returns the
response with its status code. Routes turn domain errors into HTTP errors and hold no
business logic and no file access.

## Contents

| File | Endpoints | Service | Errors → status |
|---|---|---|---|
| `health.py` | `GET /health` | none | none |
| `restaurant_routes.py` | `GET /restaurants?cuisine=`, `GET /restaurants/{restaurant_id}`, `POST /restaurants` (201), `PATCH /restaurants/{restaurant_id}` (writes: `CurrentRestaurantOwner`, documented with `auth_responses("restaurant_owner")`) | `RestaurantServiceDependency` | `RestaurantNotFoundError` → 404 (also for restaurants the owner doesn't own), `AccountNotFoundError` on create → 403 |
| `menu_routes.py` | `GET /restaurants/{restaurant_id}/menu`, `POST /restaurants/{restaurant_id}/menu` (201), `PATCH /restaurants/{restaurant_id}/menu/{menu_item_id}` (writes: `CurrentRestaurantOwner`) | `MenuServiceDependency` | `MenuRestaurantNotFoundError` → 404, `MenuItemNotFoundError` → 404, `MenuReadError` → 500 (`GET` menu) |
| `report_routes.py` | `GET /reports` (admins only: `require_role("admin")` and `auth_responses("admin")` on the router) | `ReportServiceDependency` | 401 for token errors, 403 for callers without the administrator role |
| `cart_routes.py` | `GET /cart` (read-only: 404 when there is no active cart), `POST /cart` (gets or creates the cart), `DELETE /cart`, `POST /cart/items`, `PATCH /cart/items/{item_id}`, `DELETE /cart/items/{item_id}` | `CartServiceDependency` | Missing cart or item → 404, conflicts → 409, validation → 422, storage errors → 500, mapped by one app-wide handler for `CartServiceError` registered in `main.py`. The customer comes from `CurrentCustomer`; 401/403 documented with `auth_responses("customer")` on the router. |
| `accounts/auth_routes.py` | `POST /auth/sign-in`, `GET /auth/me`, `POST /auth/sign-out` (204, also for unknown tokens) | `AuthService`; `/auth/me` uses `AccountService` | `InvalidCredentialsError` → 401 with `WWW-Authenticate: Bearer`, `AccountDeactivatedError` → 403. Token errors come from `dependencies/auth.py` |
| `accounts/customer_routes.py` | `POST /customers` (201, registers a customer), `GET /customers/me`, `PATCH /customers/me`, `POST /customers/me/addresses` (201), `PATCH`/`DELETE /customers/me/addresses/{address_id}` (204), `POST /customers/me/deactivate` (204) (customers only, via `CurrentCustomer` from `dependencies/auth.py`; 401/403 documented with `auth_responses("customer")`) | `AccountService` | `EmailAlreadyRegisteredError` → 409, `DeliveryAddressNotFoundError` → 404. Token and role errors (401, 403) come from `dependencies/auth.py` |

Each `*_routes.py` file and `health.py` exposes a `router` that `main.py` registers with `app.include_router`.

## How it connects

- `main.py` (repo root) registers every router. A new feature's router is not reachable
  until it is added there.
- Routes call `services/` only, never `repositories/`.
- Routes receive their service as a parameter (`RestaurantServiceDependency`,
  `AccountServiceDependency`, `Depends(get_order_service)`, ...) from a provider in
  `dependencies/`, which builds it from `config.py` paths. Routes never construct services or
  repositories.
  Protected routes declare `CurrentCustomer`, `CurrentRestaurantOwner`, `get_current_account` or
  `require_role(...)` from `dependencies/auth.py`, and document the 401/403 with `auth_responses(...)`.
- Request bodies and responses are typed with `models/`, so FastAPI rejects bad input with a
  422 before the route runs and builds `/docs` from the same models.
- Tests reach the routes through `TestClient(app)`. They either point the `config.py` env paths at
  `tmp_path` files (the `client` fixture does this for restaurants and menus) or swap a provider
  with `monkeypatch.setitem(app.dependency_overrides, <provider>, ...)`.
- `frontend/src/api/` calls these endpoints. Changing a path, status code, or response model
  changes the frontend contract.

## Conventions

- One file per feature, named `<feature>_routes.py`, with one module-level `router`.
- Every route declares `response_model`, a `description`, and its error codes in
  `responses={...}`. Creates return 201. `GET` never changes stored data (RFC 9110 "safe" methods).
- Catch only the named domain errors the service raises and re-raise as
  `HTTPException(status_code=..., detail=str(error)) from error`. Never catch `ValueError`
  or `Exception`. Storage errors from repositories are left to become a 500.
- Validate ID path parameters on every route that takes them, not only the `GET` routes.
  Reuse the ID type from `models/` and only add a description:
  `restaurant_id: Annotated[RestaurantId, Path(description=...)]`. Don't write
  `restaurant_id: RestaurantId = Path(...)`: FastAPI then silently drops the 8-character rule.
- Not yet true:
  - `PATCH /restaurants/{id}` catches `ValueError` and checks for `None` (F17).
  - `PATCH /restaurants/{id}` takes `restaurant_id` as a plain `str`, so it skips the ID rule (F20).
  - `PATCH .../menu/{id}` hardcodes its 404 message instead of using `str(error)` (F21).

auth_routes.py provides POST /auth/sign-in, GET /auth/me, and POST /auth/sign-out.
Restaurant and menu writes require an owner and are scoped to their restaurants. Browse requests are public.

order_routes.py uses `CurrentCustomer` from `dependencies/auth.py` for order details and history. `PATCH /orders/{order_id}/status` (restaurant_owner) moves an order through the kitchen steps, and `POST /orders/{order_id}/cancel` (customer, restaurant_owner) cancels it. Invalid moves return 409.

delivery_routes.py manages deliveries under `/deliveries` (create, get, assign driver, start, complete). Every route requires a restaurant owner. The linked order's restaurant controls access. Foreign resources return 404 and rule violations return 409.

POST /checkout accepts a cart ID and an optional saved delivery address ID. The route
passes the authenticated customer ID to CheckoutService and translates checkout
errors into 404, 409, or 503. Successful requests return 201 with the saved order.

`GET /orders` lists orders for staff and accepts an optional `status` filter. Owners see
only their restaurants and administrators see all orders. `GET /deliveries` is owner-only
and scopes results by the linked order.
