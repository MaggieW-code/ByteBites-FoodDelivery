# Food Delivery

Food Delivery is a COSC 310 university team project. It supports restaurant
discovery, menus, customer accounts, carts, checkout, orders, delivery
management, and reporting, with a FastAPI backend and a React frontend.

## Milestone 3 release 

The complete application runs from two prebuilt Docker images; nothing needs to be built,
installed or configured. Requires Docker with the Compose plugin, and ports 1234 and 8000 free.

```bash
# in docs/milestone3/, with backend-m3.tar and frontend-m3.tar from the m3-release GitHub Release
docker load -i backend-m3.tar
docker load -i frontend-m3.tar
docker compose up -d
```

- App: http://localhost:1234 · API docs: http://localhost:8000/docs
- Demo accounts, step-by-step demonstration scenarios, and reset instructions:
  [docs/milestone3/README.md](docs/milestone3/README.md)

## Technology stack

- Python
- FastAPI and Uvicorn
- Pydantic (provided by FastAPI)
- pytest and FastAPI `TestClient`
- JSON persistence (no database)
- React and TypeScript (frontend, bundled with Parcel)
- Git and GitHub

## Current status

The following features are implemented, with pytest coverage:

- **Restaurant discovery:** list restaurants and view restaurant details.
- **Restaurant management:** create and update restaurants.
- **Menu browsing:** view a restaurant's menu.
- **Menu management:** add and update menu items.
- **Customer accounts:** register, sign in and out, profile, delivery addresses, deactivate.
- **Shopping cart:** one active cart per customer, from one restaurant at a time.
- **Checkout and orders:** check out the cart into a saved order, then view your orders.

The React frontend includes a landing page, a restaurant discovery list,
restaurant details and menu views, and forms for creating and updating
restaurants.

## Architecture overview

The planned architecture is:

**Frontend → FastAPI Routes → Services → Repositories → JSON Persistence**

Routes handle HTTP concerns, services contain business logic, and repositories
hide persistence details. See [docs/architecture.md](docs/architecture.md) for
the layer responsibilities.

### Naming Convention for Branches:
`name/feature/short-description-here`

## Repository structure

```text
main.py
backend/
├── app/
│   ├── routes/
│   ├── services/
│   ├── repositories/
│   ├── models/
│   └── data/
│       ├── restaurants.json
│       └── menus.json
└── tests/
frontend/
├── index.html
└── src/
    ├── api/
    ├── components/
    ├── hooks/
    ├── layouts/
    ├── lib/
    ├── pages/
    ├── routes/
    └── types/
docs/
├── README.md
├── DOCKER.md
├── milestone3/          # Docker: release compose + compose.dev.yaml, Dockerfiles, nginx config, seed data copies
├── agent_usage.md
├── architecture.md
├── architecture_improvements.md
├── scrum.md
├── team-agreement.md
└── PROVENANCE.md
```

## Backend setup

From the repository root, create and activate a virtual environment:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

## Start FastAPI

From the repository root, with the virtual environment activated:

```bash
uvicorn main:app --reload
```

The API will be available at `http://127.0.0.1:8000`. Interactive API docs
are available at `http://127.0.0.1:8000/docs`.

### Or run with Docker

All Docker files live in `docs/milestone3/`; run compose from there (the repo root has no
compose file):

```bash
cd docs/milestone3
docker compose -f compose.yaml -f compose.dev.yaml up -d --build
```

Starts the backend (same URL) and the frontend at `http://localhost:1234`. The backend
keeps its data across `docker compose down`; `docker compose down -v` resets it to the seed
data. See [docs/DOCKER.md](docs/DOCKER.md).

**Teaching Team:** deploy the Milestone 3 release from the prebuilt images with
[docs/milestone3/README.md](docs/milestone3/README.md): `docker load` both `.tar` files, then
`docker compose up -d` in `docs/milestone3/`.

## Frontend setup

From the repository root, with the backend running:

```bash
cd frontend
npm install
npm run test
npm start
```

Parcel serves the app locally and prints the URL. See
[frontend/README.md](frontend/README.md) for more detail.

## Endpoints

### Authentication and roles

Sign in with `POST /auth/sign-in`. In Swagger UI at `/docs`, choose **Authorize** and
paste the returned `access_token`. Other clients send `Authorization: Bearer <access_token>`.
Protected endpoints return `401` for missing or invalid credentials and `403` for a
valid session without the required role or an active account.

| Account role | Access |
|---|---|
| Customer (`customer`) | Own profile, addresses, cart, checkout, and orders. Can cancel an owned order while it is placed. |
| Restaurant owner (`restaurant_owner`) | Create a restaurant and manage its menu, orders, and deliveries. Access is scoped to owned restaurants. |
| Administrator (`admin`) | View reports and perform permitted kitchen updates and order cancellations across restaurants. |

Health, restaurant and menu browsing, customer registration, and sign-in are public API
operations. Every signed-in role can use `GET /auth/me` and `POST /auth/sign-out`.
Foreign restaurants, orders, and deliveries return `404` to owners. Signing out accepts an already-revoked token.

### Health

- `GET /health` — returns `{"status": "ok"}` to confirm the API is running.

### Restaurants

- `GET /restaurants` — returns the list of restaurants, each with `id`,
  `name`, `cuisine`, `rating`, `address`, and `is_active`. The bundled
  `backend/app/data/restaurants.json` file ships with representative sample
  data, so this endpoint works out of the box.
- `GET /restaurants/{restaurant_id}` — returns one restaurant.
  `restaurant_id` must be 8 characters (e.g. `rest_001`). Returns `404` if
  the restaurant does not exist.
- `POST /restaurants` — creates a restaurant. Body: `name`, `cuisine`,
  `address` (all required, non-empty). Returns `201` with the created
  restaurant.
- `PATCH /restaurants/{restaurant_id}` — updates any of `name`, `cuisine`,
  or `address`. Returns `422` for an empty, null or invalid update or a malformed ID,
  and `404` if the restaurant does not exist or isn't yours.

### Menus

- `GET /restaurants/{restaurant_id}/menu` — returns the restaurant's menu
  (`restaurant_id`, `currency`, `items`). A restaurant with no items returns
  an empty menu. Returns `404` if the restaurant does not exist.
- `POST /restaurants/{restaurant_id}/menu` — adds a menu item. Body: `name`,
  `category`, `price` (0 or more), `is_available`, and optional
  `description`. Returns `201` with the created item, including its
  generated `id`. Returns `404` if the restaurant does not exist and `422` if
  `restaurant_id` is not 8 characters; nothing is saved in either case.
- `PATCH /restaurants/{restaurant_id}/menu/{menu_item_id}` — updates any of
  `name`, `category`, `price`, or `is_available`. Returns `404` if the menu
  item does not exist for that restaurant and `422` if `restaurant_id` or
  `menu_item_id` is not 8 characters; nothing is saved in either case.

### Customers

- `POST /customers` — registers a customer. Body: `full_name`, `email`,
  `phone` (all required; `email` must be a valid address; `phone` must be a real Canadian number in
  any common format, e.g. `(250) 222-1234`, and is returned as `+12502221234`) and
  `password` (8–128 characters).
  Returns `201` with the new customer (`id`, `full_name`, `email`, `phone`,
  `is_active`, `role`, `delivery_addresses`), never the password. A `role`
  in the body is ignored: this endpoint only creates customers. Returns
  `409` if the email is already registered (emails are trimmed and
  lowercased first). Sign in afterwards with `POST /auth/sign-in`.
- `GET /customers/me` — the signed-in customer's own profile (same shape as
  above). Send `Authorization: Bearer <token>`. Returns `401` without a valid
  token and `403` for a non-customer or a deactivated account.
- `PATCH /customers/me` — update the signed-in customer. Send only the fields to
  change: `full_name`, `email`, `phone`. Same rules as registration. Returns
  `200` with the updated profile, `409` if the email belongs to another account,
  and `422` for an empty body, a `null`, or an invalid value. `role`,
  `is_active`, `password` and addresses can't be changed here.
- `POST /customers/me/addresses` — add a delivery address (`label`, `address`).
  Returns `201` with the address and its new 8-character `id`.
- `PATCH /customers/me/addresses/{address_id}` — change one address; send only
  `label` and/or `address`. Returns `200`, or `404` if the customer has no
  address with that ID.
- `DELETE /customers/me/addresses/{address_id}` — remove one address. Returns
  `204`, or `404`. A customer can only reach their own addresses.
- `POST /customers/me/deactivate` — deactivate the signed-in customer and sign
  them out on every device. Returns `204`. Afterwards their tokens get `401`
  and signing in again gets `403`.

Request bodies that fail validation return `422`.

Prices are exact decimals: they are stored in `menus.json` and returned by the
API as strings (e.g. `"14.99"`). A request may send the price as a number
(`14.99`) or a decimal string (`"14.99"`). It must be 0 or more (0 is a free
item), have at most 2 decimal places, and be at most `999999.99`. Anything
else (for example `-1`, `14.999`, `1e999` or `"cheap"`) returns `422` and nothing is saved.

Menu item IDs are unique across all restaurants. New IDs are checked against
every menu before they are saved.

### Menu items in the cart and checkout

The cart and checkout price items from the restaurant's current menu (`MenuService.get_menu`).
A cart line whose item is gone, turned off or has an invalid stored price is listed in
`unavailable_item_ids` and left out of the totals; checkout returns `409` until it is removed.

### Shopping cart

Sign in with `POST /auth/sign-in` using your email and password, then send
`Authorization: Bearer <access_token>` on every cart request. The verified
customer account determines which cart is accessed.

| Method and path | Behavior |
|---|---|
| `POST /cart` | Create or return the customer's active cart. |
| `GET /cart` | Return the active cart, creating an empty one if needed. |
| `POST /cart/items?restaurant_id=rest_001` | Add an item with body `{"menu_item_id":"item_001","quantity":2}`. Adding the same item increases its quantity. |
| `PATCH /cart/items/{item_id}` | Set an existing item's quantity with body `{"quantity":3}`. |
| `DELETE /cart/items/{item_id}` | Remove an item from the active cart. |
| `DELETE /cart` | Empty the active cart and reset its restaurant. |

Restaurant and item IDs are eight characters. Quantities must be positive
integers. Every successful operation returns `200` and the cart, including
server-calculated `subtotal` and `total` as decimal strings.

Requests return `401` for missing, invalid, or expired tokens, `403` for
inactive or non-customer accounts, `404` for missing resources, `409` for
unavailable items, inactive restaurants, or restaurant mismatches on add,
`422` for invalid inputs, and `500` for storage failures. See `/docs` for the
endpoint schemas and responses.

### Checkout

Send the same `Authorization: Bearer <access_token>` header as for the cart.

| Method and path | Behavior |
|---|---|
| `POST /checkout` | Send `cart_id` from `GET /cart` and optionally a `delivery_address_id` from `GET /customers/me`. Returns `201` with the saved order. |

Checkout prices each item from the current menu using decimals. It saves the
order, including the restaurant and optional delivery address snapshots,
before closing the cart. If checkout returns `503`, retry with the same cart
and address IDs. When the order was already saved, checkout reuses it.

Returns `401` without a valid token, `403` for a non-customer or deactivated
account, `404` if the cart isn't the customer's, `409` for an empty or changed
cart, an unavailable restaurant, item or delivery address, or a mismatch with
the saved order. An invalid body returns `422`. Cart and order storage failures
return `503`.

### Orders

| Method and path | Behavior |
|---|---|
| `GET /orders/{order_id}` | One order placed by the signed-in customer. `404` if it isn't theirs. |
| `GET /customers/{customer_id}/orders` | The signed-in customer's orders (`[]` if none). `403` for another customer's ID. |

Both need a customer token (`401` without one). Orders return their stored
purchase details. Snapshot fields can be null on older orders or when no
delivery address was selected.

Staff can use `GET /orders?status=ready` to find orders ready for delivery. Owners see
only their restaurants, and administrators can see orders across restaurants. Owners
can list their deliveries with `GET /deliveries`. The owner management page shows both lists.

### Reports

`GET /reports` returns three reports from a single read of saved orders. Sign in with
an administrator account and select **Order reports** in the web app, or run the
request in `/docs`.

- **Revenue by restaurant** sums stored order totals for delivered orders, grouped
  and sorted by restaurant ID. Each row includes total and delivered order counts.
  Restaurants without deliveries appear with zero revenue.
- **Most ordered items** sums quantities on all non-cancelled orders. Items are
  grouped by restaurant ID and item ID and ranked by quantity descending. Ties
  sort by restaurant ID, then item ID, both ascending. The displayed name comes
  from the latest included order snapshot, with order ID breaking timestamp ties.
  Per-item revenue uses delivered order line totals. Decimal amounts are separated by
  recorded currency. Orders with no recorded currency are grouped under `null`.
- **Order counts by status** counts all orders, including cancelled orders, and
  returns every status with a zero for any status with no orders. Legacy M2
  `created` orders count as `placed`. With no orders, status counts are zero,
  item rankings are empty, and configured restaurants still appear.

The integrated API regression in `backend/tests/test_order_delivery_flow.py` covers
customer registration and browsing through checkout, delivery, and resulting reports.

## Run tests

From the repository root, with the virtual environment activated:

```bash
pytest
```

Tests use in-memory HTTP requests through FastAPI's `TestClient`; they do not
modify application data.

## Configurable

Restaurant data is stored as JSON at `backend/app/data/restaurants.json` by default.
Menus and their items are stored in `backend/app/data/menus.json`.

You can change these by setting environment variables to other file paths:
`RESTAURANT_TRIAL_PATH`, `MENUS_PATH`, `ACCOUNTS_PATH`, `SESSIONS_PATH`,
`CARTS_PATH` and `ORDERS_PATH`. This is useful for testing, since tests can point
to their own temporary data file instead of using the real one.

## Team development workflow

For each change, follow:

**GitHub Issue → Feature Branch → Implementation + Tests → Pull Request →
Peer Review → Merge**

Implementation work should not be committed directly to `main`. Keep changes
focused, include tests for changed behavior, and use pull requests for review. Furthermore, branches
should be deleted after merge once all work is completed.
`name/feature/short-description-of-ticket`
