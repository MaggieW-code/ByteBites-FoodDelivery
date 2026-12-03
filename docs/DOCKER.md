# Docker

## Prerequisites

- Docker with the Compose plugin (`docker compose version`)
- Ports 1234 (app) and 8000 (API) free on your machine. If one is taken, pick another:
  `FRONTEND_PORT=1235 BACKEND_PORT=8001 docker compose up -d` (from `docs/milestone3/`)

## Run from the release (Teaching Team)

Deploy, access, and demo steps live in [milestone3/README.md](milestone3/README.md): load
`backend-m3.tar` and `frontend-m3.tar`, then `docker compose up -d` next to `compose.yaml`
(in `docs/milestone3/` of a clone, or the Release download folder). It never pulls or builds.

## Configuration

No environment variables or config files are required; every setting has a default.
Optional overrides, set in the shell or a `.env` file in `docs/milestone3/`:

| Variable | Default | What it does |
|---|---|---|
| `FRONTEND_PORT` | `1234` | Host port for the app |
| `BACKEND_PORT` | `8000` | Host port for the API and its `/docs` |

The images are built for `linux/amd64`. On Apple Silicon, Docker Desktop runs them under
emulation (slower start, same behaviour).

Demo accounts: [milestone3/README.md](milestone3/README.md#demo-accounts).

## Data

The backend's data folder is the named volume `bytebites-data`. On the first `up`, Docker
fills it from the seed data baked into the image (`backend/app/data/`); after that, orders,
sign-ups and sessions survive `docker compose down`.

- Reset to the seed data: `docker compose down -v` (removes the volume).
- After changing seed data and rebuilding, run `down -v` first: an existing volume keeps its
  old data and never picks up the new seed files.

## Develop (team)

Both compose files live in `docs/milestone3/`: `compose.yaml` (release, images only) and
`compose.dev.yaml` (adds the builds, with the repo root `../..` as the context). Compose only
auto-merges a file named `compose.override.yaml`, so the dev file is loaded only when named;
that is what guarantees the Teaching Team's plain `docker compose up` can never build:

```bash
cd docs/milestone3
docker compose -f compose.yaml -f compose.dev.yaml up -d --build   # rebuild from source and start
docker compose logs -f backend   # follow the logs (or: frontend)
```

Make the release `.tar` files from a clean checkout of the release commit (`git status`
shows nothing), because the build copies your local data files into the image:

```bash
cd docs/milestone3
docker compose -f compose.yaml -f compose.dev.yaml build
docker save -o backend-m3.tar bytebites-backend:m3
docker save -o frontend-m3.tar bytebites-frontend:m3
```

Upload them as `m3-release` GitHub Release assets, never in the repo (`*.tar` is
git-ignored). Attach `docs/milestone3/compose.yaml` to the same Release so the Teaching Team can run it
without cloning.

## CI

`.github/workflows/docker.yml` runs on PRs into `main` and epic branches: it checks the
seed data copies in `docs/milestone3/` match `backend/app/data/`, builds both images, starts
them from `docs/milestone3/` with `--wait` (fails if the backend never turns healthy), and
curls the app, the `/api` proxy, and the backend `/health`.

## Notes

- `docs/milestone3/backend.Dockerfile.dockerignore` lets only `main.py`, `requirements.txt` and
  `backend/` into the build, minus tests and runtime data.
- `PYTHONDONTWRITEBYTECODE=1` skips `.pyc` files; `PYTHONUNBUFFERED=1` makes logs show
  up right away.
- The backend container runs as the non-root `bytebites` user.
- The frontend image builds the app with Node, then keeps only the built files in an
  unprivileged nginx image (non-root, port 8080 inside the container).
- The browser calls the API at `/api` on the app's own port; nginx forwards it to the
  backend container. Same origin, so CORS doesn't apply.
- AI use is recorded in [PROVENANCE.md](PROVENANCE.md).
