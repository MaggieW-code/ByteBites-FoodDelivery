# dependencies

## Purpose

FastAPI dependencies that run before a route's own code. They build each feature's services
from `config.py` paths and answer "who is calling?" and "are they allowed?", so routes stay
HTTP-only and services stay free of HTTP.

## Contents

| File | Dependency | Returns | Errors → status |
|---|---|---|---|
| `accounts.py` | `get_auth_service`, `AuthServiceDependency` | `AuthService` built from the `config.py` accounts and sessions paths and token lifetime | none |
| | `get_account_service`, `AccountServiceDependency` | `AccountService` built from the same paths | none |
| `auth.py` | `get_bearer_token` | The token from `Authorization: Bearer <token>` | Missing header, wrong scheme, or empty token → 401 |
| | `get_current_account` | `AuthenticatedAccount` (`id`, `role`) for the token | `InvalidTokenError`, `SessionExpiredError` → 401; `AccountDeactivatedError` → 403 |
| | `require_role(*roles)` | A dependency that passes only those roles and returns the account | Wrong role → 403 |
| | `CurrentCustomer`, `CurrentRestaurantOwner` | `require_role("customer")` / `require_role("restaurant_owner")` as `Annotated` types | Authentication or role errors → 401/403 |
| | `RestaurantOwnerProfile` | The owner's full `RestaurantAccount` (with `owned_restaurant_ids`), for restaurant and menu writes | Not an active owner → 403 |
| | `auth_responses(role=None)` | OpenAPI docs for the 401 (with `WWW-Authenticate`) and 403 above. Without a role, the 403 is the deactivated-account case | none |
| `orders.py` | `get_order_repository`, `get_order_service`, `get_report_service` | Order repository (`ORDERS_PATH`), order service, and report service | none |
| `deliveries.py` | `get_delivery_repository`, `get_delivery_service` | Delivery repository (`DELIVERIES_PATH`) and the delivery service, which uses the order service | none |
| `commerce.py` | `get_cart_service`, `get_checkout_service` | Cart and checkout services. Both use the configured menu store; checkout shares the order repository with the order routes | none |

Every 401 carries `WWW-Authenticate: Bearer`. `bearer_scheme` (`HTTPBearer`) also adds the
"Authorize" button to `/docs`.

## How it connects

- Routes declare them as parameters: `customer: CurrentCustomer`,
  `account_service: AccountServiceDependency`, or `dependencies=[Depends(require_role("admin"))]`
  when the route only needs the gate.
- `auth.py` uses `accounts.py` to get `AuthService` and `AccountService`, and translates their
  domain errors into HTTP errors, the same job routes do for their own services.
- Tests replace a provider with `app.dependency_overrides[get_auth_service] = ...`, or override
  `get_current_account` to act as a given caller.

## Conventions

- One file per feature builds that feature's services (`<feature>.py`). `auth.py` holds only
  the auth gates and their OpenAPI docs.
- Coarse checks (signed in, role) live here. Rules about specific data (this cart is yours)
  live in the service that owns that data.
- Routes merge their own codes into `auth_responses(...)` with `|` instead of writing 401/403
  descriptions by hand.
- Catch only named domain errors; never `Exception`.
- Not yet true: cart, checkout, order, delivery and report routes still write their 401/403
  descriptions inline, and restaurant and menu routes use `restaurant_manager_responses`.
