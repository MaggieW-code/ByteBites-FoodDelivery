# pages

## Purpose

Top-level views: one per route. A page reads the URL, gets its data through hooks or
`api/`, and arranges components. Reusable pieces belong in `components/`.

## Contents

| File | Export | Route | Shows |
|---|---|---|---|
| `AccountPage/` | `AccountPage` | `/account` (the only public page) | Card with a Sign in / Create account switch (two radio buttons styled as one control), then the form. On success goes back to the page `RequireSignIn` sent you from, or `/restaurants`. Field errors from a 422 show under their inputs. Folder: `AccountPage.tsx` + `.module.css`, `tests/` |
| `ProfilePage/` | `ProfilePage` | `/profile` (the Account tab) | "My account": three cards. Profile (read-only details; Edit opens a form that saves only changed fields), Delivery addresses (Edit / Remove per row, + Add opens a form with Street, City, Postal code and Label (default "Home"); the parts are joined into the one `address` string the backend stores), Danger zone (deactivate after a confirm, then `/account`). Owners see "Profiles are for customer accounts". Folder: `ProfilePage.tsx` + `.module.css` (shared by its cards), `profileFeedback.ts` (error wording), `composeAddress.ts` (street + city + postal code → one line), `components/` (`ProfileDetailsCard`, `AddressesCard`, `AddressRow`, `DangerZoneCard`), `tests/` |
| `DiscoverPage/` | `DiscoverPage` | `/restaurants` | Cuisine chips (server-side filter), debounced name search (client-side), restaurant cards. Folder: `DiscoverPage.tsx` + `.module.css`, `useRestaurants.ts` (loads restaurants and cuisine options), `getCuisineOptions.ts`, `components/` (`CuisineFilter`, `RestaurantCard`), `tests/` |
| `RestaurantPage/` | `RestaurantPage` | `/restaurants/:restaurantId` (reads the id itself) | Back to Discover, a cuisine-coloured banner with the name (no photos in the data), rating / address / Open or Closed, then the menu as item cards with prices, availability, Sold out indicators, and customer ordering controls, with loading, Try again and empty states. Folder: `RestaurantPage.tsx` + `.module.css` (shared by its components), `useRestaurant.ts`, `useMenu.ts`, `formatPrice.ts`, `components/` (`RestaurantHero`, `MenuSection`), `tests/`. See `RestaurantPage/README.md` |
| `CartPage.tsx` | `CartPage` | `/cart` (customer) | Joins cart contents with restaurant and menu details and supports quantity changes, item removal, and clearing. Unavailable lines stay removable and block checkout |
| `CheckoutPage.tsx` | `CheckoutPage` | `/checkout` (customer) | Checkout entry point that sends empty carts or carts with server-flagged unavailable items back to `/cart` |
| `ReportsPage/ReportsPage.tsx` | `ReportsPage` | `/reports` | Summary metrics, revenue by restaurant, most ordered items, and status counts |

`tests/CartFlow.test.tsx` covers the menu, cart navigation, cart mutations, and route guards.

The `RestaurantManagementPage/` page lets owners create restaurants, select their own restaurants for updates, and manage
a restaurant's menu in `MenuManagementPanel.tsx` (add items, edit name, price or category, toggle availability; the
backend has no item delete or description edit). The 404 is inline JSX in `App.tsx`.

## How it connects

- `App.tsx` maps each route to a page; `GenericLayout` wraps them all.
- Pages use `api/`, `hooks/`, `lib/`, `components/`, and `types/`. Nothing but `App.tsx`
  imports a page.
- Every page shows explicit loading (`role="status"`), error (`role="alert"`), and empty
  states.

## Conventions

- One page per route, named `<Name>Page.tsx` and exporting `<Name>Page`.
- A page with private pieces gets its own folder: `DiscoverPage/` holds the page, its
  `.module.css`, its hooks and logic, and `components/` for pieces only it uses. A page
  with none stays one file.
- Pages render; data loading lives in hooks.
- Pages read their own URL params with `useParams`.
- Page tests live in `tests/<file>.test.tsx` and mock `api/` with `vi.mock`.
- Not yet true:
  - The 404 lives in `App.tsx`.
- Proposed: data from TanStack Query hooks,
  folder-per-page colocation, and after the feature-first move, pages live in
  `features/<feature>/pages/`.

`StaffFulfillmentPanel.tsx` appears on the restaurant management page and shows orders
by status and the owner's deliveries using shared cards and badges, with an action per row for the next step
(Start preparing, Mark ready, Cancel, Create delivery, Assign driver, Start delivery, Mark delivered). Each action
refreshes both lists and shows the backend's reason if it is rejected. Rows stack on narrow screens.

`CheckoutPage.tsx` presents the cart and delivery address form; it loads addresses from `GET /customers/me` (`useMyProfile`),
so an address added this session appears without a reload. Checkout can also save a new address in place (`POST /customers/me/addresses`) and selects it.
`CustomerOrderPage.tsx` shows confirmation, a progress tracker (placed → delivered), and **Cancel order** while the order is
`placed`. `CustomerOrdersPage.tsx` ("My orders", linked in the header) splits orders into active and past, newest first, with
items, total, status and a cancel action on placed orders.
