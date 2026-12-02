# Docker

## Prerequisites

- Docker with the Compose plugin (`docker compose version`)
- Ports 1234 (app) and 8000 (API) free on your machine. If one is taken, pick another:
  `FRONTEND_PORT=1235 BACKEND_PORT=8001 docker compose up -d`

## Run from the release (Teaching Team)

From the release folder (the `.tar` image and `compose.yaml`):

```bash
docker load -i bytebites-m3.tar   # load both images, no build needed
docker compose up -d              # start them
docker compose down               # stop and remove them
```

The app is at `http://localhost:1234`. The API is at `http://localhost:8000` (docs at
`/docs`).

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

From the repo root:

```bash
docker compose up -d --build     # rebuild from source and start
docker compose logs -f backend   # follow the logs (or: frontend)
```

Make the release `.tar` from a clean checkout (`git status` shows nothing), because the
build copies your local data files into the image:

```bash
docker compose build
docker save -o bytebites-m3.tar bytebites-backend:m3 bytebites-frontend:m3
```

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
