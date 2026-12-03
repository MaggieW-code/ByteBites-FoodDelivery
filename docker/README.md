# docker

## Purpose

Container build files for ByteBites. Each service has its own Dockerfile and its own
ignore file, so every image is built the same way on any machine.

## Contents

| File | What it does |
|---|---|
| `backend.Dockerfile` | Builds the FastAPI backend image on `python:3.13-slim`: installs `requirements.txt`, copies `main.py` and `backend/`, runs uvicorn on port 8000 as the non-root `bytebites` user. |
| `backend.Dockerfile.dockerignore` | Ignore file for the backend build. BuildKit picks it up automatically because it sits next to the Dockerfile with the same name. Allowlist: ignores everything, then lets in only `main.py`, `requirements.txt` and `backend/`, minus tests, bytecode, lock files and local runtime data (`sessions.json`, `orders.json`, `carts.json`, `deliveries.json`). |
| `frontend.Dockerfile` | Two stages. `node:24-slim` runs `npm ci` and the Parcel build with `API_BASE_URL=/api` (build arg). `nginx-unprivileged` (non-root, port 8080) then serves only `dist/`, so the image has no Node or `node_modules`. |
| `frontend.nginx.conf` | Serves the app and sends unknown paths to `index.html` so React Router deep links work. Proxies `/api/*` to `backend:8000` with the `/api` prefix stripped, so the page and API share one origin (no CORS). |
| `frontend.Dockerfile.dockerignore` | Allowlist: only the frontend's `package*.json`, `index.html`, `tsconfig.json`, `src/` (minus tests) and the nginx config. |

## How it connects

- `compose.yaml` (repo root) is the release file: it runs the prebuilt images only
  (`pull_policy: never`, no `build:`), and the frontend starts once the backend's `/health`
  check passes. `compose.override.yaml` (repo root) adds the build steps for development;
  `docker compose` merges it automatically. Builds use the repo root as the context, so paths
  in the Dockerfiles and ignore files are relative to the repo root, not this folder.
- The backend writes its JSON data to `/app/backend/app/data` inside the container. No volume
  is mounted on purpose: each new container starts from the seed data, and anything added
  is lost when it is removed.
- The browser only talks to the frontend container. nginx reaches the backend by its compose
  service name (`backend`), so the backend service must keep that name.
- Setup and usage: `docs/DOCKER.md`.

## Conventions

- Name files `<service>.Dockerfile` and `<service>.Dockerfile.dockerignore`.
- Order instructions from least to most often changed (dependencies before code) to keep
  the layer cache useful.
- Images run as a non-root user and start with the exec (JSON array) form of `CMD`.
