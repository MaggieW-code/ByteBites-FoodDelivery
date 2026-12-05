# Architecture

Food Delivery uses a layered architecture:

**Frontend → FastAPI Routes → Services → Repositories → JSON/CSV Persistence**

- **Frontend:** Presents the application interface and communicates with the API.
- **Routes:** Define HTTP paths, receive parameters and requests, return responses and
  status codes, and call the appropriate service.
- **Services:** Contain business rules that need stored data or span entities
  (uniqueness, ownership, state transitions), calculations, and workflow orchestration.
- **Models:** Pydantic request, response, and domain models. Rules that need only the value
  itself (format, length, allowed characters) live here as `Annotated` types, so FastAPI
  rejects bad input with 422 before a route runs.
- **Repositories:** Encapsulate storage operations and hide JSON/CSV file handling
  from the rest of the application.
- **JSON/CSV persistence:** Stores representative application data without requiring
  a database.

Business logic belongs in services rather than routes so it can be reused and tested
without an HTTP request. Persistence belongs behind repositories so storage details
can change without coupling services to file formats or file operations.

## Feature layer mapping

| Feature | Route | Service | Repository | Data file |
|---|---|---|---|---|
| Restaurants | `routes/restaurant_routes.py` (+ `dependencies/restaurants.py`, `dependencies/auth.py`) | `services/restaurant_service.py` (uses `AccountService` for ownership) | `repositories/restaurant_repository.py` | `data/restaurants.json` |
| Menus | `routes/menu_routes.py` (+ `dependencies/menus.py`, `dependencies/auth.py`) | `services/menu_service.py` (uses `AccountService` for ownership) | `repositories/menu_repository.py` | `data/menus.json` |
| Shopping cart | `routes/cart_routes.py` (+ `dependencies/cart.py`, `dependencies/auth.py`) | `services/cart_service.py` | `repositories/cart_repository.py` | `data/carts.json` |
| Checkout | `routes/checkout_routes.py` (+ `dependencies/checkout.py`, `dependencies/auth.py`) | `services/checkout_service.py` (uses cart, menu, and account services) | `repositories/order_repository.py` | `data/orders.json` |
| Orders | `routes/order_routes.py` (+ `dependencies/orders.py`, `dependencies/auth.py`) | `services/order_service.py` | `repositories/order_repository.py` | `data/orders.json` |
| Deliveries | `routes/delivery_routes.py` (+ `dependencies/deliveries.py`) | `services/delivery_service.py` (uses `OrderService`) | `repositories/delivery_repository.py` | `data/deliveries.json` |
| Reports | `routes/report_routes.py` (+ `dependencies/reports.py`, `dependencies/auth.py`) | `services/report_service.py` (uses `OrderService` and `RestaurantService`) | `repositories/order_repository.py` | `data/orders.json` (read only) |
| Auth | `routes/accounts/auth_routes.py` (+ `dependencies/accounts.py`, `dependencies/auth.py`) | `services/accounts/auth_service.py` | `repositories/accounts/account_repository.py`, `repositories/accounts/session_repository.py` | `data/accounts.json`, `data/sessions.json` |
| Customer accounts | `routes/accounts/customer_routes.py` (+ `dependencies/accounts.py`, `dependencies/auth.py`) | `services/accounts/account_service.py`, `services/accounts/account_factory.py` | `repositories/accounts/account_repository.py` | `data/accounts.json` |

Layers stay the top-level folders. Inside a layer, a feature with several files there gets
its own subfolder (`models/accounts/`, `repositories/accounts/`, `services/accounts/`,
`routes/accounts/`); a single file stays at the layer root. Subfolders never change which
layer may call which.

All backend paths are relative to `backend/app/`. Request and response shapes are
Pydantic models in `models/`. Services raise domain errors (for example,
`MenuItemNotFoundError`), and routes translate them into HTTP status codes.

`MenuService` asks `RestaurantService` whether a restaurant exists (and is active)
before returning its menu; one feature never reads another feature's repository.

### Checkout history and recovery

The checkout route supplies the authenticated customer and maps service errors to
HTTP responses. CheckoutService coordinates the cart, menu, account, and order
operations. Order history reads immutable purchase details from the saved order.
Older orders can have missing snapshot fields, and status is tracked separately.

Checkout holds the cart lock while it saves the order and closes the cart. Both
repositories share an atomic JSON writer. The order writer syncs its temporary
file before replacement, and the two files have no shared atomic commit. Failed
order saves leave the cart intact. After a cart closure failure, retry with the
same cart and address IDs to reuse the saved order. A mismatch returns 409 and
requires reconciliation before a new purchase.

## Authorization

FastAPI dependencies resolve bearer tokens and check the caller's role before the endpoint runs.
Missing, invalid, or expired tokens return HTTP 401 with a Bearer challenge. An inactive account
or insufficient role returns HTTP 403. Services enforce customer ownership of carts and orders,
and scope restaurant, menu, and delivery mutations by the owner's persisted restaurant IDs:
restaurant and menu writes through `AccountService.ensure_owns`, orders and deliveries through
`OrderService`'s staff scope (admins manage every restaurant).
Delivery authorization follows the linked order. Foreign resources return 404.
Administrators read reports and retain kitchen updates and eligible cancellations. The frontend
guards restaurant management and reporting using the verified account.

Restaurant creation saves the owner's assignment before the restaurant becomes visible.
An atomic restaurant write failure removes the assignment. A process interruption between
the two files can leave an unused assignment, but leaves no restaurant visible or editable.

## Frontend structure

The React frontend (`frontend/src/`) follows a similar separation:

- **`api/`:** Functions that call the FastAPI endpoints, so that components do
  not call `fetch` directly.
- **`pages/`:** Top-level views such as the landing, discovery, restaurant
  details, and menu pages.
- **`components/`:** Reusable UI pieces such as restaurant cards and the
  create and update forms.
- **`hooks/`:** React logic that utilize React's memory.
- **`layouts/`:** Shared page layout.
- **`lib`:** Regular functions that take and return data.
- **`routes/`:** URL-to-page routing.
- **`types/`:** TypeScript types that mirror the backend models.

