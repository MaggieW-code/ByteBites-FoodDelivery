# tests

## Purpose

Pytest suite for the backend. Every behaviour change ships with tests here. Tests never read
or write the real files in `backend/app/data/`.

## Contents

Most files are named `test_<feature>_<layer>.py`. Older user-story files test several layers
in one file.

| Layer | Files |
|---|---|
| Models | `test_restaurant_model.py`, `test_menu_item_model.py`, `test_update_menu_item_model.py` |
| Repositories | `test_restaurant_repository.py`, `test_menu_repository.py`, `test_json_list_store.py` |
| Services | `test_restaurant_service.py`, `test_menu_service.py` (ownership and injected IDs), `test_ids.py` (`new_unique_id`), `test_report_service.py` (report rules on `Mock(spec=...)` order and restaurant services) |
| Routes (HTTP) | `test_restaurant_routes.py`, `test_restaurant_management.py`, `test_menu_routes.py`, `test_health_routes.py` |
| Shopping cart | `test_cart_model.py`, `test_cart_repository.py`, `test_cart_service.py`, `test_cart_routes.py`. Covers isolated persistence, business rules (including injected cart IDs and lines whose menu item became unusable), read-only `GET /cart`, and HTTP ownership checks with bearer tokens issued through sign-in. |
| One user story across layers | `test_restaurant_details.py`, `test_restaurant_cuisine_filter.py`, `test_menu.py` |
| Config | `test_config.py` |
| Shared fixtures | `conftest.py` |
| Feature folders | `auth/`: accounts, sign-in, sessions (see its README). New features get a folder; older files move in a later refactor |

## How it connects

- `pytest.ini` at the repo root sets `pythonpath = .`, so tests import `backend.app...` and
  `main`. Run from the repo root: `.venv/bin/pytest backend/tests`.
- `conftest.py` holds the shared fixtures; pytest loads it automatically. The chain is
  `<feature>_records` → `<feature>s_file` (in `tmp_path`) → `<feature>_repository` →
  `<feature>_service` → `client`.
- `client` points `RESTAURANT_TRIAL_PATH` and `MENUS_PATH` at this test's files (the providers
  in `dependencies/` read them per request) and returns one `TestClient` on `main.app` that is
  shared for the whole session (`session_client`). The client holds no data; every test still
  gets fresh files.
- `auth/auth_helpers.py` has `accounts_for_owner(owner)`: a mocked `AccountService` whose
  `ensure_owns` runs the real rule, for service tests that need a signed-in owner. Services that
  only read take `Mock(spec=AccountService)`.
- CI runs this suite on PRs into `main`.

## Conventions

- Test the layer below through its public methods. Model tests check validation, repository
  tests check the file round trip, service tests check business rules and domain errors,
  route tests check status codes and response bodies.
- Isolation: data goes in `tmp_path`, environment variables are set with
  `monkeypatch.setenv`, and module attributes are swapped with `monkeypatch.setattr`. Never
  assign `os.environ` or module globals directly.
- Replace the whole service in route tests, not a repository's internal `data_path`.
- Fixtures shared by more than one file belong in `conftest.py`, not copied between files.
- Route tests take the `client` fixture; don't build a `TestClient` or patch routes in a test.
- To change a test's data, override the records fixture: in the file for every test there,
  or with `@pytest.mark.parametrize("<feature>_records", [...])` for one test.
- Only data-free, read-only objects get `scope="session"`. Data fixtures stay per test.
- Every route takes its service with `Depends`. To replace one, use
  `monkeypatch.setitem(app.dependency_overrides, <provider>, ...)` in a feature conftest that
  extends `client` (see `auth/conftest.py`); never patch route modules.
- Inject fakes through constructors (`new_id=`, `clock=`, `password_hasher=`) instead of
  patching `uuid` or `datetime` in a service module.

test_order_auth_flow.py exercises sign-in, order ownership, and token revocation against the configured stores.

`test_order_checkout_flow.py` covers checkout, repricing, historical snapshots,
invalid states, storage failures, and retries using isolated test data.

`test_order_delivery_flow.py` covers registration, browsing, cart, checkout, kitchen steps, delivery, and reporting. It also checks every protected operation against the OpenAPI security declaration and exercises the API role matrix with signed-in accounts.

`test_report_routes.py` covers delivered revenue, deterministic item ties, historical snapshots (including orders saved without a timezone), empty results, and read-only behavior.

test_delivery_service.py and test_delivery_repository.py cover the delivery rules and storage. test_order_service.py checks every pair of statuses against the state machine.

`test_staff_lists_are_restaurant_scoped_and_filter_status` tests filter validation, owner
isolation for both lists, and the administrator's broader order access.
