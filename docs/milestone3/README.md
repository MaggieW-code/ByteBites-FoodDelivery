# milestone3

## Purpose

The Milestone 3 Dockerized release: everything the Teaching Team needs to deploy, access, and
demonstrate ByteBites from the two prebuilt images, without the source code or a build.

## Deploy

Requirements: Docker with the Compose plugin (`docker compose version`), and ports 1234 and
8000 free.

1. Get the files, either way works:
   - **Release download:** from the `m3-release` GitHub Release, download `backend-m3.tar`,
     `frontend-m3.tar`, and `compose.yaml` into one empty folder.
   - **Repository clone:** download the two `.tar` files from the same Release into
     `docs/milestone3/` of the clone.
2. From that folder:

```bash
docker load -i backend-m3.tar
docker load -i frontend-m3.tar
docker compose up -d     # the frontend starts once the backend passes its health check
docker compose ps        # both Up, backend (healthy)
```

3. Stop: `docker compose down`. Orders, sign-ups and sessions are kept for the next `up`.
   To start over from the seed data: `docker compose down -v`.

`compose.yaml` runs the loaded images only; it never pulls or builds, in either folder. If it
says `No such image`, a `docker load` step was skipped. If a port is taken:
`FRONTEND_PORT=1235 BACKEND_PORT=8001 docker compose up -d`. No other
environment variables or configuration are required. The images are `linux/amd64`; on Apple
Silicon, Docker Desktop runs them under emulation.

## Access

| What | URL |
|---|---|
| App | http://localhost:1234 |
| API | http://localhost:8000 |
| API docs (OpenAPI) | http://localhost:8000/docs |

## Demo accounts

| Email | Password | Role |
|---|---|---|
| `customer@example.com` | `demo-password-123` | customer |
| `owner@example.com` | `owner-password-1234` | restaurant_owner of `rest_001` |
| `admin@example.com` | `admin-demo-password-1234` | admin |

## Demonstration scenarios

1. In `/docs`, sign in as the customer. Browse `rest_001`, add an available menu item to the cart,
   and check out. Record the order ID and total.
2. Switch to the restaurant owner. Move the order to preparing and ready, create its
   delivery, assign a demo driver ID, start the delivery, and complete it.
3. Sign in as the administrator and open **Order reports**. Check the order and item revenue.
   Restaurants with no delivered orders show zero revenue.
4. Check out a second cart and cancel the order while placed. Check that the report counts
   the cancellation and leaves delivered revenue unchanged.
5. Confirm that a customer token receives 403 on `GET /reports` and that delivery creation
   before an order is ready receives 409.

### Checkout reliability scenarios

- **Availability.** Add an item to a customer cart, then make it unavailable as the
  restaurant owner. Checkout returns 409. The active cart stays available and there
  is no new order in the customer's history.
- **Pricing.** Add an available item to a cart. Change its price as the owner and
  check out as the customer. The new order uses the updated price.
- **Historical address.** After the checkout snapshot changes in #182 are integrated,
  save a customer address and provide its ID to checkout. Edit the address afterward
  and retrieve the first order. It retains the original address. A new order uses the
  current address.

## Contents

| File | What it is |
|---|---|
| `compose.yaml` | Release file: runs the loaded images only (`pull_policy: never`, no `build:`). The frontend starts once the backend's `/health` check passes |
| `compose.dev.yaml` | Development only: adds `build:` to both services. Never loaded unless named: `docker compose -f compose.yaml -f compose.dev.yaml up -d --build` |
| `backend.Dockerfile` | Backend image on `python:3.13-slim`: installs `requirements.txt`, copies `main.py` and `backend/`, runs uvicorn on port 8000 as the non-root `bytebites` user |
| `backend.Dockerfile.dockerignore` | Allowlist for the backend build: only `main.py`, `requirements.txt` and `backend/`, minus tests, bytecode, lock files and runtime data (`sessions.json`, `orders.json`, `carts.json`, `deliveries.json`) |
| `frontend.Dockerfile` | Two stages: `node:24-slim` runs `npm ci` and the Parcel build with `API_BASE_URL=/api`; `nginx-unprivileged` (non-root, port 8080) serves only `dist/` |
| `frontend.Dockerfile.dockerignore` | Allowlist for the frontend build: `package*.json`, `index.html`, `tsconfig.json`, `src/` (minus tests) and the nginx config |
| `frontend.nginx.conf` | Serves the app, sends unknown paths to `index.html` for React Router, and proxies `/api/*` to `backend:8000` so the page and API share one origin (no CORS) |
| `accounts.json`, `menus.json`, `restaurants.json` | Copies of the seed data in `backend/app/data/`, which is what the image actually contains |

## How it connects

- `compose.dev.yaml` builds with the repo root (`../..`) as the context, so paths in the
  Dockerfiles and ignore files are relative to the repo root, not this folder.
- BuildKit picks up each `.dockerignore` because it sits next to its Dockerfile with the same
  name.
- The seed data stays in `backend/app/data/` because the app reads it there. The Docker CI
  workflow (`.github/workflows/docker.yml`) fails if a copy here differs, so copy it here in
  the same change.
- The backend's data folder (`/app/backend/app/data`) is the named volume `bytebites-data`.
  On the first `up`, Docker fills the empty volume from the seed data baked into the image; after
  that, data survives `down` until `down -v` removes the volume. The repositories don't change:
  they read and write the same paths, which now live on the volume. nginx reaches the backend by its compose service name, so it must stay
  `backend`.
- Development and building the release `.tar` files: `docs/DOCKER.md`.

## Conventions

- Name files `<service>.Dockerfile` and `<service>.Dockerfile.dockerignore`.
- Order instructions from least to most often changed (dependencies before code) to keep the
  layer cache useful.
- Images run as a non-root user and start with the exec (JSON array) form of `CMD`.
