# Restaurant page

## Purpose

Show the restaurant and its menu, with ordering controls for customers.

## Contents

- `RestaurantPage.tsx` and its CSS lay out restaurant details and menu cards.
- `components/` contains the restaurant hero and menu section.
- `tests/` covers restaurant details, menu states, and cart actions.

## How it connects

The page gets the signed-in account from the route guard and loads restaurant and
menu data through the shared hooks. Menu ordering updates the shared cart, which
also drives the navigation badge and cart page.
