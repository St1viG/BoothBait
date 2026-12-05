#!/bin/sh
# Starts the server. First copies the question pools that came with the image
# into the data volume, without overwriting a pool the admin panel has replaced.
set -eu

questions=${QUESTIONS_DIR:-/data/questions}
mkdir -p "$questions"
for seed in /seed/questions/*.json; do
    [ -e "$seed" ] || continue
    name=$(basename "$seed")
    case $name in _*) continue ;; esac # _sample.json is a format example, not a pool
    [ -e "$questions/$name" ] || cp "$seed" "$questions/$name"
done

exec /usr/local/bin/server "$@"
