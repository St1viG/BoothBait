#!/bin/sh
# Safe copies of the game's SQLite database, and removal of the old ones.
#
#   backup.sh once    one copy, then exit (the default)
#   backup.sh loop    a copy every BACKUP_INTERVAL_MIN minutes, until stopped
#
# The copy is made with sqlite3's online backup (".backup"), which is safe while
# the server is writing: a plain `cp` of a database in WAL mode can give a torn
# file. Each copy is checked with PRAGMA integrity_check before it gets its final
# name, so a half-written or damaged copy is never counted as a backup.
#
# Environment (all optional):
#   DB_PATH              the live database          (default /data/boothbait.db)
#   BACKUP_DIR           where copies go            (default /backups)
#   BACKUP_INTERVAL_MIN  minutes between copies     (default 10, loop mode)
#   BACKUP_KEEP          how many copies to keep    (default 36)
#
# Copies are named boothbait-YYYYMMDD-HHMMSSZ.db (UTC), so sorting by name is
# sorting by time. To restore one, see "Backups" in docs/DEPLOY.md.

set -eu

DB_PATH=${DB_PATH:-/data/boothbait.db}
BACKUP_DIR=${BACKUP_DIR:-/backups}
BACKUP_INTERVAL_MIN=${BACKUP_INTERVAL_MIN:-10}
BACKUP_KEEP=${BACKUP_KEEP:-36}

log() {
    printf '%s backup: %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"
}

fail() {
    log "$*" >&2
    return 1
}

# Numbers only: they end up in arithmetic and in awk.
case $BACKUP_INTERVAL_MIN in '' | *[!0-9]* | 0) echo "BACKUP_INTERVAL_MIN must be a whole number of minutes, at least 1" >&2; exit 2 ;; esac
case $BACKUP_KEEP in '' | *[!0-9]* | 0) echo "BACKUP_KEEP must be a whole number, at least 1" >&2; exit 2 ;; esac
# The paths go into a quoted sqlite3 dot-command, so they may not contain a quote.
case $DB_PATH$BACKUP_DIR in *"'"* | *'"'*) echo "DB_PATH and BACKUP_DIR may not contain quotes" >&2; exit 2 ;; esac

command -v sqlite3 >/dev/null 2>&1 || { echo "sqlite3 is not installed (apk add sqlite / apt install sqlite3)" >&2; exit 2; }

# One copy. Returns 1 if there was nothing to copy or the copy is not usable;
# loop mode logs that and tries again at the next interval.
backup_once() {
    [ -f "$DB_PATH" ] || { fail "no database at $DB_PATH yet, skipping"; return 1; }
    mkdir -p "$BACKUP_DIR"

    stamp=$(date -u +%Y%m%d-%H%M%SZ)
    final="$BACKUP_DIR/boothbait-$stamp.db"
    tmp="$BACKUP_DIR/.tmp-$stamp-$$.db" # a leading dot keeps it out of the list below

    # ".timeout" waits for a writer instead of failing at once with "database is locked".
    if ! sqlite3 "$DB_PATH" ".timeout 10000" ".backup '$tmp'"; then
        rm -f "$tmp"
        fail "sqlite3 .backup failed"
        return 1
    fi

    result=$(sqlite3 "$tmp" "PRAGMA integrity_check;" 2>&1 || true)
    if [ "$result" != "ok" ]; then
        rm -f "$tmp"
        fail "the copy failed its integrity check: $result"
        return 1
    fi

    # Two copies within one second would share a name; the later one wins.
    mv -f "$tmp" "$final"
    log "wrote $final ($(wc -c <"$final" | tr -d ' ') bytes)"
    prune
}

# Deletes all but the newest BACKUP_KEEP copies.
prune() {
    ls -1 "$BACKUP_DIR" | grep '^boothbait-[0-9]\{8\}-[0-9]\{6\}Z\.db$' | sort \
        | awk -v keep="$BACKUP_KEEP" '{ name[NR] = $0 } END { for (i = 1; i <= NR - keep; i++) print name[i] }' \
        | while IFS= read -r old; do
            rm -f "$BACKUP_DIR/$old"
            log "removed $old"
        done
}

mode=${1:-once}
case $mode in
once)
    backup_once
    ;;
loop)
    # As PID 1 in a container, a shell ignores SIGTERM unless it traps it, and
    # a foreground sleep would delay the trap: sleep in the background and wait.
    sleeper=
    trap '[ -z "$sleeper" ] || kill "$sleeper" 2>/dev/null; log "stopping"; exit 0' INT TERM
    log "every $BACKUP_INTERVAL_MIN min, keeping $BACKUP_KEEP, $DB_PATH -> $BACKUP_DIR"
    while :; do
        backup_once || true
        sleep $((BACKUP_INTERVAL_MIN * 60)) &
        sleeper=$!
        wait "$sleeper" || true
        sleeper=
    done
    ;;
*)
    echo "usage: backup.sh [once|loop]" >&2
    exit 2
    ;;
esac
