# syntax=docker/dockerfile:1
# Copies the SQLite database every few minutes (deploy/backup.sh in loop mode).
# Build context is the repository root (see docker-compose.yml).

FROM alpine:3
RUN apk add --no-cache sqlite \
    && addgroup -g 10001 app && adduser -D -u 10001 -G app app \
    && mkdir -p /backups && chown app:app /backups
COPY deploy/backup.sh /usr/local/bin/backup.sh
USER app
ENV DB_PATH=/data/boothbait.db \
    BACKUP_DIR=/backups \
    BACKUP_INTERVAL_MIN=10 \
    BACKUP_KEEP=36
VOLUME /backups
ENTRYPOINT ["sh", "/usr/local/bin/backup.sh"]
CMD ["loop"]
