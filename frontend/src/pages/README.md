# pages

## Purpose

Top-level views: one per route. A page reads the URL, gets its data through hooks or
`api/`, and arranges components. Reusable pieces belong in `components/`.

## Contents

| File | Export | Route | Shows |
|---|---|---|---|
| `LandingView.tsx` | `Landing` | `/` | Restaurant discovery and links to management or reports based on the signed-in role |
| `ReportsPage/ReportsPage.tsx` | `ReportsPage` | `/reports` | Revenue by restaurant, most ordered items, and status counts |
| `AccountView.tsx` | `Account` | `/account` (the only public page) | Sign in or register (toggle); on success goes back to the page `RequireSignIn` sent you from, or `/restaurants`. Field errors from a 422 show under their inputs |
| `ProfileView.tsx` | `Profile` | `/profile` | The signed-in customer's details (saves only changed fields), delivery addresses (add, edit, remove), and deactivate (asks to confirm, then goes to `/account`). Owners see "Profiles are for customer accounts" |
| `DiscoverView.tsx` | `Discover` | `/restaurants` | Cuisine filter (server-side), debounced name search (client-side), restaurant list |
| `RestaurantDetailsView.tsx` | `RestaurantDetails` | `/restaurants/:restaurantId` (via a wrapper in `App.tsx` that reads the param) | Restaurant fields, then its menu |
| `RestaurantMenuView.tsx` | `RestaurantMenu` | none: rendered inside the details page | Menu items, prices, availability, retry on failure |

The `RestaurantManagementPage/` page lets owners create restaurants and select their own restaurants for updates. The 404 is inline JSX in `App.tsx`.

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
  - Files are `*View.tsx` and exports drop the suffix (`Discover`), so names don't match.
  - Each page fetches in its own `useEffect` (F31); `DiscoverView` builds the cuisine
    options itself.
  - `RestaurantMenuView` is a section, not a page (F28); the management page and 404 live
    in `App.tsx`.
- Proposed: data from TanStack Query hooks,
  folder-per-page colocation, and after the feature-first move, pages live in
  `features/<feature>/pages/`.

`StaffFulfillmentPanel.tsx` appears on the restaurant management page and shows orders
by status and the owner's deliveries.
