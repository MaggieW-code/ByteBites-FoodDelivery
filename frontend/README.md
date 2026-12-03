# frontend

## Purpose

The ByteBites website: a React + TypeScript app where customers sign in, browse restaurants,
read menus, and manage their account. It gets all its data from the FastAPI backend.

## Contents

| Path | What it is |
|---|---|
| `index.html` | The one HTML page; loads the fonts and `src/index.tsx` |
| `src/` | All app code (see `src/README.md`) |
| `package.json` | Scripts and dependencies. Let npm manage `package-lock.json`; never edit it by hand |
| `tsconfig.json` | TypeScript settings (`strict`) |
| `dist/` | Build output (git-ignored) |

Stack: React 19, React Router 7, TypeScript, Parcel (dev server and bundler), Vitest.

### The pages

| URL | Page | What you can do |
|---|---|---|
| `/account` | Sign in / Create account | The only page you can see signed out |
| `/` → `/restaurants` | Discover (the main page) | Search restaurants, filter by cuisine chips |
| `/restaurants/:id` | Restaurant | See its details and menu |
| `/profile` | My account (the Account tab) | Edit your details and delivery addresses, deactivate |
| `/manage/restaurants` | Manage (owners only, in the header) | Create and update restaurants (not redesigned yet) |

### How the code is organised

```
src/
  styles/      tokens.css (every colour, size, spacing) + global.css (base look)
  components/  shared UI: Button, Field, Card, Badge
  layouts/     the header around every page
  pages/       one folder per page: the page, its CSS, its hooks, its private components, its tests
  hooks/       shared React logic (who is signed in, debounce)
  lib/         small pure helper functions
  api/         the only code that talks to the backend
  types/       TypeScript shapes of the backend's data
```

## How it connects

- Data flows one way: **page → hook → `api/` → backend**. Pages only display things;
  hooks load the data; only `api/` calls `fetch`.
- `src/types/` copies the backend's Pydantic models by hand, so change them together.
- The backend URL is `API_BASE_URL` (`src/api/client.ts`), baked in at build time. It
  defaults to `http://127.0.0.1:8000` for `npm start`; the Docker image uses `/api`, which
  nginx passes to the backend (`docs/milestone3/README.md`).
- Run it (start the backend first, from the repo root):
  - `npm install`, then `npm start` → http://localhost:1234
  - Demo customer: `customer@example.com` / `demo-password-123`
  - `npm test` runs the Vitest tests; `npm run build` builds to `dist/`

## Conventions

- **Styling:** each component has a CSS Module next to it (`Button.module.css`, imported
  as `* as styles`). Use tokens (`var(--color-primary)`), never raw colours or sizes.
  Details: `src/styles/README.md`.
- **Reuse before you build:** use `Button`, `Field`, `Card` and `Badge` from `components/`.
  Something only one page needs lives in that page's folder.
- **Naming:** PascalCase for components, their files and types (`RestaurantCard.tsx`);
  camelCase for functions, hooks and other files (`useMenu.ts`). Pages are
  `<Name>Page/<Name>Page.tsx`.
- **Tests** sit next to the code in a `tests/` folder (`<file>.test.ts(x)`) and mock `api/`.
- **Accessibility:** every input has a label, errors use `role="alert"`, loading uses
  `role="status"`, buttons are real `<button>`s.
- TypeScript types disappear at runtime: the backend is the real validation.
- Not yet true:
  - TypeScript is not installed, so nothing type-checks the code (F29).
  - No linter, and CI never runs the frontend tests or build (F34).
  - Unused code: `routes/CustomerRouter.ts` (also hardcodes the backend URL, F15),
    `components/RestaurantCard.tsx`, `pages/LandingView.tsx`, the `express` dependencies (F28).
  - `api/restaurants.ts` and `api/menus.ts` write user-facing error text; pages should.
  - Not redesigned yet: Manage restaurants and the 404 page (both in `App.tsx`).
  - Some names break the conventions (`layouts/generic_layout/`, `test_*.test.ts`).
- Proposed:
  - Feature-first folders: `app/`, `features/<feature>/`, `shared/`.
  - Layout routes with role guards and a central `paths` helper.
  - Frontend types generated from the backend's OpenAPI schema.
  - Localization: `t()` catalogues, backend error codes, and `Intl` formatting in one place.
