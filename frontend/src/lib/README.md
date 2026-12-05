# lib

## Purpose

Plain TypeScript functions: data in, data out. No React, no `fetch`, no side effects, so
they are trivial to test and reuse.

## Contents

| File | Function | Used by |
|---|---|---|
| `searchRestaurants.ts` | `searchRestaurants(restaurants, query)`: restaurants whose name contains the query, case-insensitive; a blank query returns all | `DiscoverPage` (client-side name search, no backend request) |
| `tests/test_searchRestaurants.test.ts` | 8 Vitest cases | |
| `joinClassNames.ts` | `joinClassNames(...names)`: the set class names joined with spaces, skipping empty, `false`, `null` and `undefined` | `components/` (Button, Field, Card) |
| `tests/joinClassNames.test.ts` | 3 Vitest cases | |
| `orderStatus.ts` | `ORDER_PROGRESS` (the backend's status order), `statusLabel` (order and delivery statuses), `orderStatusTone`, `isActiveOrder`, `canCustomerCancel` (only while `placed`) | `CustomerOrderPage`, `CustomerOrdersPage`, `StaffFulfillmentPanel` |
| `getTileTone.ts` | `getTileTone(cuisine)`: a stable index 0–3 picking the restaurant tile colours (`--color-tile-N-*` tokens). Hash-based, so two cuisines can share a colour | `DiscoverPage` `RestaurantCard` |
| `tests/getTileTone.test.ts` | 3 Vitest cases | |
| `formatPrice.ts` | Formats money in the menu currency | Restaurant menu and cart page |

## How it connects

- Called by pages, components, and hooks. Uses only `types/`.
- Filtering here runs on data already loaded from `api/`; server-side filters (like
  `?cuisine=`) stay in `api/`.

## Conventions

- Pure functions: same input, same output; never mutate the input array.
- One main export per file, named after the file (camelCase).
- Every function has tests in `tests/<file>.test.ts`.
- Not yet true: single-letter names (`q`, `r`) and `==` in
  `searchRestaurants.ts`; the test file has a `test_` prefix (F27).
- Page-only logic lives in the page's folder, not here (e.g.
  `pages/DiscoverPage/getCuisineOptions.ts`).
- Proposed: `format.ts` for `Intl` number, price, and
  date formatting with the current locale. After a feature-first move, feature-specific
  functions move into their feature; `shared/lib/` keeps generic ones.
