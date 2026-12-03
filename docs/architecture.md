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
| Restaurants | `routes/restaurant_routes.py` | `services/restaurant_service.py` | `repositories/restaurant_repository.py` | `data/restaurants.json` |
| Menus | `routes/menu_routes.py` | `services/menu_service.py` | `repositories/menu_repository.py` | `data/menus.json` |
| Shopping cart | `routes/cart_routes.py`, `routes/cart_auth.py` (+ `dependencies/commerce.py`) | `services/cart_service.py` | `repositories/cart_repository.py` | `data/carts.json` |
| Checkout | `routes/checkout_routes.py` (+ `dependencies/commerce.py`, `routes/auth_dependencies.py`) | `services/checkout_service.py` (uses cart, menu, restaurant, and account services) | `repositories/order_repository.py` | `data/orders.json` |
| Orders | `routes/order_routes.py` (+ `dependencies/orders.py`, `routes/auth_dependencies.py`) | `services/order_service.py` | `repositories/order_repository.py` | `data/orders.json` |
| Deliveries | `routes/delivery_routes.py` (+ `dependencies/deliveries.py`) | `services/delivery_service.py` (uses `OrderService`) | `repositories/delivery_repository.py` | `data/deliveries.json` |
| Auth | `routes/accounts/auth_routes.py` (+ `dependencies/auth.py`) | `services/accounts/auth_service.py` | `repositories/accounts/account_repository.py`, `repositories/accounts/session_repository.py` | `data/accounts.json`, `data/sessions.json` |
| Customer accounts | `routes/accounts/customer_routes.py` (+ `dependencies/auth.py`) | `services/accounts/account_service.py`, `services/accounts/account_factory.py` | `repositories/accounts/account_repository.py` | `data/accounts.json` |

Layers stay the top-level folders. Inside a layer, a feature with several files there gets
its own subfolder (`models/accounts/`, `repositories/accounts/`, `services/accounts/`,
`routes/accounts/`); a single file stays at the layer root. Subfolders never change which
layer may call which.

All backend paths are relative to `backend/app/`. Request and response shapes are
Pydantic models in `models/`. Services raise domain errors (for example,
`MenuItemNotFoundError`), and routes translate them into HTTP status codes.

`MenuService` also uses `RestaurantRepository` so that it can check whether a
restaurant exists before returning its menu.

### Checkout history and recovery

Checkout accepts an optional `delivery_address_id` belonging to the signed-in customer.
A new order records the selected address, restaurant name and address, currency, and
item and total values at checkout. Requests without a delivery address continue to
work. Old orders can have missing snapshot fields. Order history and reporting should
read the order's stored transaction fields and treat missing snapshots as unknown.
Lifecycle code should update status separately from the immutable transaction fields.

Checkout holds the cart lock while saving the order and then closing the cart. Each file
is replaced atomically. The order repository flushes and syncs its temporary file before
replacement. The order and cart remain separate files with no shared atomic commit or
power-loss durability guarantee across both replacements.

If order storage fails, checkout returns 503 and leaves the cart unchanged. If order
storage succeeds but closing the cart fails, the order is already visible in order
history. Retry checkout with the same cart and address IDs after storage recovers.
Checkout uses a deterministic order ID for that customer and cart, returns the saved
snapshot, and closes the cart if its restaurant and item quantities still match. If the
cart was edited or a different address ID is supplied, checkout returns 409. Reconcile
the existing order and pending cart before submitting a new purchase.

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

