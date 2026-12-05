# syntax=docker/dockerfile:1
# The Go server. Build context is the repository root (see docker-compose.yml).

ARG GO_VERSION=1.27

FROM golang:${GO_VERSION}-alpine AS build
WORKDIR /src
# go.sum does not exist until the first dependency (SQLite, task BE2) lands.
COPY backend/go.mod backend/go.sum* ./
RUN --mount=type=cache,target=/go/pkg/mod go mod download
COPY backend/ ./
# No CGO: the SQLite driver is modernc.org/sqlite, plain Go, so the binary is
# static and runs on any base image.
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/server ./cmd/server

FROM alpine:3
# uid 10001 is also the user of the backup container, so both can open the
# database (SQLite's -wal and -shm files must belong to one user).
RUN addgroup -g 10001 app && adduser -D -u 10001 -G app app \
    && mkdir -p /data /seed \
    && chown app:app /data
COPY --from=build /out/server /usr/local/bin/server
# Question pools shipped with the code. The entrypoint copies the ones that are
# missing into /data/questions, which is a volume the admin panel may rewrite.
COPY backend/data/questions/ /seed/questions/
COPY deploy/backend-entrypoint.sh /usr/local/bin/backend-entrypoint.sh
USER app
ENV ADDR=:8080 \
    DB_PATH=/data/boothbait.db \
    QUESTIONS_DIR=/data/questions
EXPOSE 8080
VOLUME /data
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/health || exit 1
ENTRYPOINT ["sh", "/usr/local/bin/backend-entrypoint.sh"]
