# Docker Setup & Useage Documentation 

## Prerequisites

## Backend 

## Frontend 

## Running 
**Build the image in the background**
```
docker compose up -d --build
```
**Follow the backends logs while it runs detatched**
```
docker compose logs -f backend
```
**Stop and remove containers** (add `-v` to also delete volumes which resets the data inputed into the seeded files)
```
docker compose down
```

# Engineering Decisions & Notes
- [AI Useage](docs/PROVENANCE.md)

**Why Use `.dockerignore` files**
`.dockerignore` is like `.gitignore`, but for `docker build`. It decides which files the build is allowed to see. Each of our `Dockerfiles` has its own ignore file, so local junk, test data and secrets can't get into the image. That keeps the image clean and makes it the same no matter whose machine builds it.


**Repository Volumes**
By using Dockers volume system for our data we can keep changes to data out of our working tree and have the ability to update, delete, and create new entries. The beauty of this is that data persists image builds, crashes, and restarts unless explicitely told to drop volumes. It is worth noting that whenever working on a updated branch developers need to wipe their container volume and rebuild in order to keep data from becoming obsolete. 

**Dockerfile Notes**
```mermaid
graph LR
    A[Starting Image] --> B[Environment Variables]
    B --> C[Working Directory & Install Dependencies]
    C --> D[Copy Code Needed]
    D --> E[Create User & Drop Root User]
    E --> F[Running Commands]
```

`DONTWRITEBYTECODE`: Stops container from storing Python cache files.
`UNBUFFERED`: Makes log output show up immediately in docker logs. 

