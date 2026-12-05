# syntax=docker/dockerfile:1
# Builds the frontend and, when run, copies the result into /srv, the volume
# Caddy serves. It is a one-shot job: it exits when the copy is done.
# Build context is the repository root (see docker-compose.yml).

ARG NODE_VERSION=26

FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY frontend/ ./
# Same as `npm run build`: tsc -b && vite build. Do not set VITE_MOCK here: it
# would put the mock server into the build.
RUN npm run build

FROM alpine:3
COPY --from=build /app/dist /dist
# Empty /srv first so files of an older build do not stay behind.
CMD ["sh", "-c", "find /srv -mindepth 1 -delete && cp -a /dist/. /srv/ && echo 'frontend copied to /srv'"]
