# pages

## Purpose

Top-level views: one per route. A page reads the URL, gets its data through hooks or
`api/`, and arranges components. Reusable pieces belong in `components/`.

## Contents

| File | Export | Route | Shows |
|---|---|---|---|
| `LandingView.tsx` | `Landing` | none: `/` now redirects to `/restaurants` (Discover is the main page) | Unused. Its links moved to the header tabs. Kept until #174 merges, because that PR edits it |
| `AccountPage/` | `AccountPage` | `/account` (the only public page) | Card with a Sign in / Create account switch (two radio buttons styled as one control), then the form. On success goes back to the page `RequireSignIn` sent you from, or `/restaurants`. Field errors from a 422 show under their inputs. Folder: `AccountPage.tsx` + `.module.css`, `tests/` |
| `ProfilePage/` | `ProfilePage` | `/profile` (the Account tab) | "My account": three cards. Profile (read-only details; Edit opens a form that saves only changed fields), Delivery addresses (Edit / Remove per row, + Add opens a form with Street, City, Postal code and Label (default "Home"); the parts are joined into the one `address` string the backend stores), Danger zone (deactivate after a confirm, then `/account`). Owners see "Profiles are for customer accounts". Folder: `ProfilePage.tsx` + `.module.css` (shared by its cards), `profileFeedback.ts` (error wording), `composeAddress.ts` (street + city + postal code → one line), `components/` (`ProfileDetailsCard`, `AddressesCard`, `AddressRow`, `DangerZoneCard`), `tests/` |
| `DiscoverPage/` | `DiscoverPage` | `/restaurants` | Cuisine chips (server-side filter), debounced name search (client-side), restaurant cards. Folder: `DiscoverPage.tsx` + `.module.css`, `useRestaurants.ts` (loads restaurants and cuisine options), `getCuisineOptions.ts`, `components/` (`CuisineFilter`, `RestaurantCard`), `tests/` |
| `RestaurantPage/` | `RestaurantPage` | `/restaurants/:restaurantId` (reads the id itself) | Back to Discover, a cuisine-coloured banner with the name (no photos in the data), rating / address / Open or Closed, then the menu as item cards with prices and Sold out, with loading, Try again and empty states. Folder: `RestaurantPage.tsx` + `.module.css` (shared by its components), `useRestaurant.ts`, `useMenu.ts`, `formatPrice.ts`, `components/` (`RestaurantHero`, `MenuSection`), `tests/` |

The 404 page is inline JSX in `App.tsx`.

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
  - `LandingView.tsx` is still `*View.tsx` (and unused, see above).
  - The 404 page lives in `App.tsx`.
- Proposed: data from TanStack Query hooks,
  folder-per-page colocation, and after the feature-first move, pages live in
  `features/<feature>/pages/`.

`ReportsPage/` displays the administrator's order summary, restaurant revenue, statuses and item rankings. `RestaurantManagementPage/` uses shared cards and fields for the signed-in owner's restaurant forms.

`StaffFulfillmentPanel.tsx` appears on the restaurant management page and uses shared cards, buttons and badges for the status filter and the owner's orders and deliveries.
