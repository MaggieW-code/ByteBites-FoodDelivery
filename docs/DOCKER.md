# Docker

## Prerequisites

- Docker with the Compose plugin (`docker compose version`)
- Port 8000 free on your machine

## Run from the release (Teaching Team)

From the release folder (the `.tar` image and `compose.yaml`):

```bash
docker load -i bytebites-backend-m3.tar   # load the image, no build needed
docker compose up -d                      # start it
docker compose down                       # stop and remove it
```

The API is at `http://localhost:8000` (docs at `/docs`).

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
docker compose logs -f backend   # follow the logs
```

Make the release `.tar` from a clean checkout (`git status` shows nothing), because the
build copies your local data files into the image:

```bash
docker compose build
docker save -o bytebites-backend-m3.tar bytebites-backend:m3
```

## Notes

- `docker/backend.Dockerfile.dockerignore` lets only `main.py`, `requirements.txt` and
  `backend/` into the build, minus tests and runtime data.
- `PYTHONDONTWRITEBYTECODE=1` skips `.pyc` files; `PYTHONUNBUFFERED=1` makes logs show
  up right away.
- The container runs as the non-root `bytebites` user.
- AI use is recorded in [PROVENANCE.md](PROVENANCE.md).
