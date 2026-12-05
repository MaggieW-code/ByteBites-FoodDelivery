# api

## Purpose

The only frontend code that talks to the backend. Each function wraps one endpoint, so
pages and components call a typed function instead of `fetch`.

## Contents

| File | Functions → endpoint | Used by |
|---|---|---|
| `restaurants.ts` | `fetchRestaurants(cuisine?)` → `GET /restaurants`, `fetchRestaurantById` → `GET /restaurants/{id}`, `createRestaurant` → `POST /restaurants`, `updateRestaurant` → `PATCH /restaurants/{id}` | `DiscoverPage` (via `useRestaurants`), `RestaurantPage` (via `useRestaurant`), `CreateRestaurantForm`, `UpdateRestaurantForm` |
| `client.ts` | `API_BASE_URL` (env `API_BASE_URL`, read at build time, default `http://127.0.0.1:8000`; every file here uses it); the saved token (`getAccessToken`, `saveAccessToken`, `clearAccessToken`, in `localStorage`, with `subscribeToAccessToken` for session changes); `request<T>()` (JSON, `response.ok` check, throws `ApiError`; with `isAuthenticated: true` it sends the token, and a 401 for the current token clears it and fires `SESSION_EXPIRED_EVENT`); `ApiError` (`status`, `detail`, `fieldErrors` for 422); `errorMessage(failure, fallback)` (the backend's text `detail`, or the fallback) | `accounts.ts`, `useCurrentAccount`, `GenericLayout` |
| `accounts.ts` | `registerCustomer` → `POST /customers`, `signIn` → `POST /auth/sign-in` (saves the token), `getCurrentAccount` → `GET /auth/me`, `signOut` → `POST /auth/sign-out` (always forgets the token), `getMyProfile` / `updateMyProfile` → `GET` / `PATCH /customers/me`, `addMyAddress` / `updateMyAddress` / `removeMyAddress` → `/customers/me/addresses`, `deactivateMyAccount` → `POST /customers/me/deactivate` (then forgets the token) | `AccountPage`, `ProfilePage`, `useCurrentAccount`, `useMyProfile`, `GenericLayout` |
| `menus.ts` | `fetchMenu(restaurantId, signal?)` → `GET /restaurants/{id}/menu`; `createMenuItem` → `POST` and `updateMenuItem` → `PATCH /restaurants/{id}/menu[/{item}]` (owner) | `RestaurantPage` (via `useMenu`), `MenuManagementPanel` |
| `reports.ts` | `fetchReports(signal?)` → authenticated `GET /reports` | `useOrderReports` |
| `cart.ts` | `getCart` → `GET /cart` (returns `null` for `404 No active cart`), `addCartItem` → `POST /cart/items`, `updateCartItem` / `removeCartItem` → `PATCH` / `DELETE /cart/items/{item_id}`, `clearCart` → `DELETE /cart` | `useCart` |

## How it connects

- Calls the FastAPI routes in `backend/app/routes/`; a change to a path, status code, or
  response model there changes this folder.
- Returns types from `types/`. Throws an `Error` on any non-2xx response; callers catch it
  and show a message.
- Restaurant writes and report reads use `client.ts` to send the signed-in user's bearer token.

## Conventions

- One file per backend feature, named after it (`restaurants.ts`).
- Every function encodes path parameters with `encodeURIComponent`, checks
  `response.ok`, and returns a typed promise.
- Read functions accept an optional `AbortSignal` so a page can cancel stale requests.
- Not yet true:
  - `restaurants.ts` and `menus.ts` use `API_BASE_URL` but still call `fetch` and handle
    errors their own way instead of `request<T>()`; they move to it in a follow-up (F15, F30).
  - Request types live here instead of `types/` (F16).
  - Errors are handled three different ways, user-facing text is written here, and
    `createRestaurant` / `updateRestaurant` show the backend's raw response body to the
    user (F30).
- Proposed: one `client.ts` with the base URL and a
  fetch wrapper that throws a typed `ApiError` (status + backend error `code`). The UI picks
  the words, which is also what localization needs.

`staffFulfillment.ts` uses the shared authenticated client for `GET /orders` and `GET /deliveries`, and for the
owner actions: `updateOrderStatus` (`PATCH /orders/{id}/status`), `cancelOrder`, `createDelivery`,
`assignDriver`, `startDelivery` and `completeDelivery`.

`customerOrders.ts` submits checkout, reads customer orders, and cancels one (`cancelCustomerOrder`, `POST /orders/{id}/cancel`).
