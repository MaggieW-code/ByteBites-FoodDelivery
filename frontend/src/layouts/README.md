# layouts

## Purpose

The frame shared by many pages: header, navigation, and where page content goes. Pages
supply the content; layouts never fetch data or hold page logic.

## Contents

| Path | Renders | Used by |
|---|---|---|
| `generic_layout/GenericLayout.tsx` | Header: ByteBites wordmark on the left (plain text, not a link); while a token is saved, centred Discover and Account tabs, plus Manage for restaurant owners and Reports for admins (the current page's tab is underlined) and, on the right, the account's name (from `useCurrentAccount`) and Sign out. Then `children`. Listens for `SESSION_EXPIRED_EVENT` and sends you to `/account`, remembering the page. Styled by `GenericLayout.module.css` | `App.tsx`, wrapping every route |

## How it connects

- `App.tsx` wraps the whole `<Routes>` in `GenericLayout`, so every page, including 404,
  gets the same header.
- The layout mounts the shared cart provider. Verified customers get a cart link with an icon and a shared quantity badge.
  Cart errors are displayed on the restaurant menu and cart page.
- Uses `NavLink` from React Router for navigation links.

## Conventions

- Layouts nest: `RootLayout` (the app frame every page gets: brand header, language
  switcher) → one layout per audience (`CustomerLayout`, `AdminLayout`) → pages. Add a
  middle layout only when its pages share UI, and never nest deeper than these three levels.
- Each layout has its own folder named after it: `RootLayout/` holds `RootLayout.tsx`,
  `RootLayout.module.css`, and a `components/` folder for pieces only that layout uses
  (`Header`, `LanguageSwitcher`). Components shared with pages stay in `src/components/`.
- A layout renders shared chrome plus a slot for the page; nothing page-specific.
- Localization: the layout owns the language switcher and translates its own strings. The
  locale provider sits at the app root (above every layout), and each component translates
  its own text with `t()`.
- Not yet true:
  - The `generic_layout/` folder is snake_case; a single-file layout needs no folder (F27).
  - One layout wraps every route, so customer and admin pages can't differ.
- Proposed: layouts become **layout routes** that render
  `<Outlet />`. `GenericLayout` is renamed `RootLayout` and stays the top of the tree;
  `CustomerLayout` and `AdminLayout` nest under it, with `RequireRole` guard routes for the
  Auth epic. After a feature-first move they live in `shared/layouts/`.
