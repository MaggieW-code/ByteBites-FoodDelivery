# styles

## Purpose

App-wide CSS: the design tokens every component styles itself with.

## Contents

| File | Role |
|---|---|
| `tokens.css` | Design tokens as CSS variables on `:root`: colours, fonts, type sizes, spacing, radii, shadows, layout widths |
| `global.css` | Base styles for plain elements (body, headings, links, `main`, form fields, buttons, focus outline, `role="alert"`), built from the tokens. Also default spacing (8px or more) between the fields, buttons and sections of forms and sections that have no `class` |
| `Dashboard.module.css` | Shared token-based cards, grids and scrollable tables for reporting and owner management |

## How it connects

- Imported once in `src/index.tsx` (tokens first, then global), so they apply on every page.
- Component styles read them with `var(--name)`.
- The fonts (Bricolage Grotesque, DM Sans) load from Google Fonts in `index.html`. Offline,
  the stacks fall back to `system-ui`.
- The values come from the ByteBites style guide design.

## Conventions

- `global.css` styles elements only, never classes. Its spacing rules use `:not([class])`, so a
  component that sets its own class controls its own spacing and the two never add up. Component CSS Modules override it, because a
  class selector beats an element selector.
- Never write a raw colour, size or radius in component CSS; add or reuse a token here.
- Names describe the role, not the value: `--color-primary`, not `--color-red`.
- Spacing steps are multiples of 4: `--space-N` is `N × 4px`.

`CustomerOrder.module.css` shares the checkout, confirmation, and order history layout, the order progress tracker,
and the order cards. `Dashboard.module.css` also styles the owner row actions and the menu management list.
