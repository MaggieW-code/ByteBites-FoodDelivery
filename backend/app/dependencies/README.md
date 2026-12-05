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
| `restaurants.py` | `get_restaurant_repository`, `get_restaurant_service`, `RestaurantServiceDependency` | Restaurant repository (`RESTAURANT_TRIAL_PATH`) and `RestaurantService`, which receives `AccountService` | none |
| `menus.py` | `get_menu_repository`, `get_menu_service`, `MenuServiceDependency` | Menu repository (`MENUS_PATH`) and `MenuService`, which receives the restaurant repository and `AccountService` | none |
| `auth.py` | `get_bearer_token` | The token from `Authorization: Bearer <token>` | Missing header, wrong scheme, or empty token → 401 |
| | `get_current_account` | `AuthenticatedAccount` (`id`, `role`) for the token | `InvalidTokenError`, `SessionExpiredError` → 401; `AccountDeactivatedError` → 403 |
| | `require_role(*roles)` | A dependency that passes only those roles and returns the account | Wrong role → 403 |
| | `CurrentCustomer`, `CurrentRestaurantOwner` | `require_role("customer")` / `require_role("restaurant_owner")` as `Annotated` types | Authentication or role errors → 401/403 |
| | `auth_responses(*roles)` | OpenAPI docs for the 401 (with `WWW-Authenticate`) and 403 above; pass the roles `require_role` allows. Without roles, the 403 is the deactivated-account case | none |
| `orders.py` | `get_order_repository`, `get_order_service` | Order repository (`ORDERS_PATH`) and the order service | none |
| `reports.py` | `get_report_service`, `ReportServiceDependency` | `ReportService`, built from `get_order_service` and `get_restaurant_service` | none |
| `deliveries.py` | `get_delivery_repository`, `get_delivery_service` | Delivery repository (`DELIVERIES_PATH`) and the delivery service, which uses the order service | none |
| `cart.py` | `get_cart_repository`, `get_cart_service`, `CartServiceDependency` | Cart repository (`CARTS_PATH`) and `CartService`, which uses `get_menu_service` | none |
| `checkout.py` | `get_checkout_service`, `CheckoutServiceDependency` | `CheckoutService`, built from the cart, menu and account services and the order repository it shares with the order routes | none |

Every 401 carries `WWW-Authenticate: Bearer`. `bearer_scheme` (`HTTPBearer`) also adds the
"Authorize" button to `/docs`.

## How it connects

- Routes declare them as parameters: `owner: CurrentRestaurantOwner`,
  `restaurant_service: RestaurantServiceDependency`, or `dependencies=[Depends(require_role("admin"))]`
  when the route only needs the gate.
- `auth.py` uses `accounts.py` to get `AuthService` and `AccountService`, and translates their
  domain errors into HTTP errors, the same job routes do for their own services.
- Tests replace a provider with `app.dependency_overrides[get_auth_service] = ...`, or override
  `get_current_account` to act as a given caller.

## Conventions

- One file per feature builds that feature's services (`<feature>.py`). `auth.py` holds only
  the auth gates and their OpenAPI docs.
- Coarse checks (signed in, role) live here. Rules about specific data (this cart is yours,
  this restaurant is yours via `AccountService.ensure_owns`) live in the service that owns that data.
- Routes merge their own codes into `auth_responses(...)` with `|` instead of writing 401/403
  descriptions by hand. Every protected route does this; a router whose routes all share one gate
  (cart, reports, deliveries) sets it once on the `APIRouter`.
- Catch only named domain errors; never `Exception`.
