# Docker

## Prerequisites

- Docker with the Compose plugin (`docker compose version`)
- Ports 1234 (app) and 8000 (API) free on your machine. If one is taken, pick another:
  `FRONTEND_PORT=1235 BACKEND_PORT=8001 docker compose up -d`

## Run from the release (Teaching Team)

From the release folder (`frontend-m3.tar`, `backend-m3.tar` and `compose.yaml`):

```bash
docker load -i backend-m3.tar    # load the images, no build needed
docker load -i frontend-m3.tar
docker compose up -d             # start them; the frontend waits until the backend is healthy
docker compose down              # stop and remove them
```

The app is at `http://localhost:1234`. The API is at `http://localhost:8000` (docs at
`/docs`).

`compose.yaml` only runs the loaded images: it never pulls or builds. If `up` says an image
is missing, a `docker load` step was skipped.

## Configuration

No environment variables or config files are required; every setting has a default.
Optional overrides, set in the shell or a `.env` file next to `compose.yaml`:

| Variable | Default | What it does |
|---|---|---|
| `FRONTEND_PORT` | `1234` | Host port for the app |
| `BACKEND_PORT` | `8000` | Host port for the API and its `/docs` |

The images are built for `linux/amd64`. On Apple Silicon, Docker Desktop runs them under
emulation (slower start, same behaviour).

## Demo accounts

| Email | Password | Role |
|---|---|---|
| `customer@example.com` | `demo-password-123` | customer |
| `owner@example.com` | `owner-password-1234` | restaurant_owner |

## Data

The container starts with the seed data in `backend/app/data/`. Anything you add while it
runs is lost when the container is removed. That's on purpose: every `down` + `up` starts
fresh.

## Develop (team)

From the repo root. `docker compose` merges `compose.override.yaml` automatically, which
adds the build steps to the release file:

```bash
docker compose up -d --build     # rebuild from source and start
docker compose logs -f backend   # follow the logs (or: frontend)
```

Make the release `.tar` files from a clean checkout of the release commit (`git status`
shows nothing), because the build copies your local data files into the image:

```bash
docker compose build
docker save -o backend-m3.tar bytebites-backend:m3
docker save -o frontend-m3.tar bytebites-frontend:m3
```

Share them as GitHub Release assets, never in the repo (`*.tar` is git-ignored). The release
folder holds the two `.tar` files and `compose.yaml` only, without `compose.override.yaml`.

## Notes

- `docker/backend.Dockerfile.dockerignore` lets only `main.py`, `requirements.txt` and
  `backend/` into the build, minus tests and runtime data.
- `PYTHONDONTWRITEBYTECODE=1` skips `.pyc` files; `PYTHONUNBUFFERED=1` makes logs show
  up right away.
- The backend container runs as the non-root `bytebites` user.
- The frontend image builds the app with Node, then keeps only the built files in an
  unprivileged nginx image (non-root, port 8080 inside the container).
- The browser calls the API at `/api` on the app's own port; nginx forwards it to the
  backend container. Same origin, so CORS doesn't apply.
- AI use is recorded in [PROVENANCE.md](PROVENANCE.md).
