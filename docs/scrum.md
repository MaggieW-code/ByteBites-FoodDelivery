# Scrum Log

This document records team meetings, task distribution, key decisions, progress, blockers, and milestone reviews for the ByteBites Food Delivery project.

---

# Milestone 0 — Foundation Gate

## September 23, 2026 — Planning Meeting

### Meeting Goals

- Review the requirements for Milestone 0.
- Distribute Milestone 0 tickets among team members.
- Agree on the persistence format for representative restaurant data.
- Establish expected completion timelines.

### Task Distribution

| Team Member | Assigned Tickets |
|---|---|
| Yibing Wang | M0-01, M0-02, M0-09, M0-11 |
| Maison Gulyas | M0-05, M0-07, M0-08 |
| Junho Kim | M0-06, M0-10 |
| Guransh Sandhu | M0-03, M0-04 |

### Outcome

- Planning the completion before Friday Lab. 
- The team discussed how representative restaurant data should be stored.
- Milestone 0 work was divided among team members.
- Each assigned task had a clear owner.
- JSON was selected as the persistence format.
- Team members began working on their assigned tickets.

---

## September 25, 2026 — Lab Work Session

### Activities

During the lab, team members:

- Worked on their assigned Milestone 0 tickets.
- Discussed implementation questions as they came up.
- Helped each other resolve questions related to different sections of Milestone 0.
- Reviewed progress toward the Milestone 0 submission.

### Outcome

Milestone 0 implementation and documentation work continued toward the submission deadline.

---

## September 25, 2026 — 9:00 PM Submission Meeting

### Meeting Goals

- Review the completed Milestone 0 work.
- Confirm that team members were satisfied with the documentation and submission.
- Identify any final changes required before submission.

### Outcome

The team reviewed the submission materials together and confirmed that everyone was satisfied with the document to be submitted.

---

# Milestone 1 — Restaurant Discovery and Menu Management

## October 2, 2026 — Planning Meeting

### Meeting Goals

- Review the requirements for Milestone 1.
- Split the restaurant discovery, restaurant management, and menu management epics into sub-tickets.
- Agree on the frontend structure.

### Task Distribution

| Team Member | Assigned Work |
|---|---|
| Maison Gulyas | Frontend architecture, restaurant list view (sub-29), restaurant search (sub-36)|
| Yibing Wang | Restaurant details view (sub-41), menu details view (sub-48), landing page, restaurant filter (sub-36)|
| Junho Kim | Menu management: add and update menu items (epic-28) |
| Guransh Sandhu | Restaurant creation and update, with React forms |

### Outcome

- Milestone 1 work was divided into epics, and each sub-ticket had a clear owner.
- Team members began working on their assigned tickets.

---

## October 9, 2026 — Weekly Meeting

### Meeting Goals

- Review progress on assigned tickets.
- Discuss blockers and implementation questions.

### Progress Reported

- The `MenuItem` model and `MenuRepository` add method were in place.
- Restaurant creation and update were implemented on the backend.
- Frontend architecture work was about to begin.

### Outcome

- Team members continued work on their tickets, aiming to have features ready for the next meeting.

---

## October 16, 2026 — Weekly Meeting

### Meeting Goals

- Review the completed Milestone 1 features.
- Integrate the feature branches and resolve merge issues.

### Progress Reported

- Frontend architecture, restaurant list, details, and menu views, and the landing page were merged.
- Menu add and update endpoints were completed with tests.
- React forms for creating and updating restaurants were completed.

### Outcome

- Menu add and update were adapted to the shared `menus.json` structure.
- Merge issues in the frontend (`DiscoverView` and dependencies) were fixed.

---

## Progress Log

| Date | Member | Work Completed |
|---|---|---|
| October 8, 2026 | Junho Kim | Added the `MenuItem` model and `MenuRepository` with an add method. |
| October 8, 2026 | Guransh Sandhu | Implemented restaurant creation and updates (`POST`/`PATCH /restaurants`). |
| October 12, 2026 | Maison Gulyas | Set up the React frontend architecture, layout, routing, and restaurant list view. |
| October 13, 2026 | Junho Kim | Added `MenuService`, `POST` and `PATCH` menu item routes, and their tests. |
| October 15, 2026 | Yibing Wang | Implemented the restaurant details feature. |
| October 15, 2026 | Guransh Sandhu | Added React forms for creating and updating restaurants. |
| October 16, 2026 | Yibing Wang | Implemented the menu endpoint and frontend menu display; added the landing page and URL navigation. Implementing restaurant filtering. |
| October 16, 2026 | Junho Kim | Adapted menu add and update to the `menus.json` structure; restored `DiscoverView` and fixed frontend dependencies. |
| October 16, 2026 | Maison Gulyas | Implemented restaurant search. |

---

## Key Decisions

- Menus are stored per restaurant in `menus.json` (`restaurant_id`, `currency`, `items`), and menu add and update were adapted to this shared structure.
- `MenuService` checks that the restaurant exists, using `RestaurantRepository`.
- Frontend API calls are grouped under `frontend/src/api/`.

## Blockers

- Two features modelled menu data differently. This was resolved by moving menu add and update onto the `menus.json` structure.
- Merging the branches broke `DiscoverView` and the frontend dependencies. This was fixed by restoring `DiscoverView` from `main` and reinstalling the dependencies.

---

# Milestone 3 — System Completion, Reliability & Release

## November 28, 2026 — Initial Milestone Planning

### Meeting Goals

- Review the Milestone 3 checkpoint and the role breakdown Junho shared.
- Identify the work needed to build on Milestone 2 and prepare a reproducible release.

### Outcome

- The team identified four work areas: Docker and release, checkout reliability, order and delivery management, and reporting, authorization, and end-to-end QA.
- The team planned to confirm individual responsibilities and the review schedule at the Tuesday meeting.

---

## December 1, 2026 — Role and Integration Planning, 6:00 PM

### Meeting Goals

- Confirm who owns each work area and discuss dependencies between the changes.
- Set deadlines for PRs, reviews, integration, and demo preparation.

### Task Distribution

| Team Member | Assigned Work |
|---|---|
| Maison Gulyas | Docker packaging and release preparation, including demo data and launch instructions. |
| Yibing Wang | Checkout reliability, authoritative totals, historical order snapshots, and regression tests. |
| Junho Kim | Order lifecycle, delivery management, and state consistency tests. |
| Guransh Sandhu | Reporting, role enforcement, OpenAPI verification, and end-to-end fulfillment QA. |

### Outcome

- By 7:00 PM, responsibilities and integration priorities were clear.
- The team set Wednesday night as the deadline to open PRs and reserved Thursday from 6:00 to 8:00 PM for a team walkthrough and Friday demo preparation.

---

## December 2, 2026 — Pull Request Checkpoint

### Activities

- The team used Wednesday night as the target for opening milestone PRs so reviewers had time to read the diffs and identify dependencies.

---

## December 3, 2026 — Integration and Demo Preparation, 6:00–8:00 PM

### Meeting Goals

- Walk through individual contributions and rehearse the integrated demo flow.
- Work through merge conflicts and PR review comments.

### Outcome

- Review and integration focused on checkout reliability, order and delivery state, restaurant-scoped access, and reporting.
- The team used the shared M3 integration branch to bring the core work together. The integration was tracked in [#186](https://github.com/MaggieW-code/ByteBites-FoodDelivery/pull/186).

---

## December 4, 2026 — Final Review and UI Follow-up

### Activities

- The team finalized changes and reviews and picked up remaining frontend work.
- The reporting and restaurant-owner UI polish was submitted in [#192](https://github.com/MaggieW-code/ByteBites-FoodDelivery/pull/192).
- The remaining customer ordering flow was tracked under [#194](https://github.com/MaggieW-code/ByteBites-FoodDelivery/issues/194). Yibing took cart integration and the menu/cart UI. Guransh took checkout, order confirmation, and frontend testing. The checkout and confirmation work was submitted in [#199](https://github.com/MaggieW-code/ByteBites-FoodDelivery/pull/199).

### Outcome

- The core M3 integration landed on `main`.
- The frontend follow-ups remained separate for review. The full browser walkthrough from adding a menu item through checkout and confirmation still needed the cart and checkout changes to be tested together.
