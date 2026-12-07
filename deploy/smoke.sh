#!/bin/sh
# Checks a running deployment from the outside, through the proxy, the way a
# phone reaches it.
#
#   smoke.sh [BASE_URL]       default: PUBLIC_URL, or https://$DOMAIN, or http://localhost
#
# Checks, in order:
#   1. GET /health          200 and {"status":"ok"} from the Go server
#   2. GET /                200 and HTML (the frontend build)
#   3. GET /scan?code=x     200 and HTML (single page app fallback)
#   4. GET /assets/nope.js  404, not the app's page
#   5. GET /api/nope        answered by the Go server, not by the SPA fallback
#   6. GET /api/ws          101 Switching Protocols (WebSocket through the proxy)
#   7. OPTIONS /api/scan    a CORS preflight from SMOKE_ORIGIN is allowed (only
#                           when SMOKE_ORIGIN is set)
#
# Checks 1 to 5 and 7 must pass. Check 6 only gives a warning while the server has no
# WebSocket yet (task BE1); set SMOKE_STRICT=1 to make it fail too.
#
# Environment: SMOKE_INSECURE=1 accepts a certificate that does not verify
# (Caddy's local one); SMOKE_RETRIES (default 15) and SMOKE_RETRY_DELAY seconds
# (default 2) wait for a server that is still starting.
#
# The online demo, with the frontend on its own host (docs/DEPLOY.md):
#   SMOKE_API_ONLY=1  BASE_URL is the API alone: checks 2 to 4 are skipped.
#   SMOKE_ORIGIN      the frontend's address, the Origin a browser sends. The
#                     WebSocket check uses it (default BASE_URL), and check 7 runs.
# Exit code: 0 all good, 1 a check failed, 2 curl is missing.

set -u

command -v curl >/dev/null 2>&1 || { echo "curl is not installed" >&2; exit 2; }

base=${1:-${PUBLIC_URL:-}}
if [ -z "$base" ]; then
    if [ -n "${DOMAIN:-}" ] && [ "${DOMAIN#:}" = "$DOMAIN" ]; then base="https://$DOMAIN"; else base=http://localhost; fi
fi
base=${base%/}
origin=${SMOKE_ORIGIN:-$base}
origin=${origin%/}
api_only=${SMOKE_API_ONLY:-0}

insecure=
[ "${SMOKE_INSECURE:-0}" = 1 ] && insecure=-k
retries=${SMOKE_RETRIES:-15}
delay=${SMOKE_RETRY_DELAY:-2}

tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT INT TERM
failed=0

pass() { printf 'ok    %s\n' "$1"; }
bad() { printf 'FAIL  %s\n' "$1"; failed=1; }

# get PATH: prints the HTTP status, leaves the body in $tmp. 000 means no answer.
get() {
    # shellcheck disable=SC2086 # $insecure is empty or one flag
    curl -sS $insecure --max-time 10 -o "$tmp" -w '%{http_code}' "$base$1" 2>/dev/null || true
}

echo "smoke: $base"
[ "$origin" != "$base" ] && echo "smoke: as a page of $origin"

# 1. Health, with retries: the stack may have just been started.
n=0
status=000
while [ "$n" -lt "$retries" ]; do
    status=$(get /health)
    [ "$status" = 200 ] && break
    n=$((n + 1))
    [ "$n" -lt "$retries" ] && sleep "$delay"
done
if [ "$status" = 200 ] && grep -q '"status" *: *"ok"' "$tmp"; then
    pass "/health 200 $(tr -d '\n' <"$tmp")"
else
    bad "/health gave $status after $n tries (is the stack up, and is the certificate ready?)"
fi

if [ "$api_only" = 1 ]; then
    echo "skip  checks 2 to 4: SMOKE_API_ONLY=1, the frontend is hosted elsewhere"
else
    # 2. The frontend.
    status=$(get /)
    if [ "$status" = 200 ] && grep -qi '<div id="root"' "$tmp"; then pass "/ is the app (200, HTML)"; else bad "/ gave $status or not the app's page"; fi

    # 3. A route of the app, as a scanned QR code opens it.
    status=$(get '/scan?code=smoke')
    if [ "$status" = 200 ] && grep -qi '<div id="root"' "$tmp"; then pass "/scan?code=... falls back to the app"; else bad "/scan?code=... gave $status"; fi

    # 4. A missing asset must not be the app's page.
    status=$(get /assets/smoke-does-not-exist.js)
    if [ "$status" = 404 ]; then pass "missing asset is 404"; else bad "missing asset gave $status, wanted 404"; fi
fi

# 5. /api/ goes to the Go server. Whatever it says, it must not be the app's HTML.
status=$(get /api/smoke-does-not-exist)
if [ "$status" != 000 ] && ! grep -qi '<div id="root"' "$tmp"; then pass "/api/ reaches the backend (gave $status)"; else bad "/api/ gave $status or the app's page"; fi

# 6. WebSocket upgrade. curl waits for frames after the 101, so it is cut off by
# --max-time; the status line is what counts.
# shellcheck disable=SC2086
status=$(curl -sS $insecure --max-time 3 -o /dev/null -w '%{http_code}' \
    -H 'Connection: Upgrade' -H 'Upgrade: websocket' \
    -H 'Sec-WebSocket-Version: 13' -H 'Sec-WebSocket-Key: c21va2UtdGVzdC0xMjM0NQ==' \
    -H "Origin: $origin" "$base/api/ws" 2>/dev/null || true)
if [ "$status" = 101 ]; then
    pass "/api/ws upgrades to a WebSocket"
elif [ "${SMOKE_STRICT:-0}" = 1 ]; then
    bad "/api/ws gave $status, wanted 101"
else
    printf 'warn  /api/ws gave %s, wanted 101 (fine until BE1 is deployed; SMOKE_STRICT=1 makes it fail)\n' "$status"
fi

# 7. CORS: the frontend's origin may call the API. Only asked when the frontend
# has its own host; behind one host there is no other origin.
if [ -n "${SMOKE_ORIGIN:-}" ]; then
    # shellcheck disable=SC2086
    headers=$(curl -sS $insecure --max-time 10 -o /dev/null -D - -X OPTIONS \
        -H "Origin: $origin" -H 'Access-Control-Request-Method: POST' \
        -H 'Access-Control-Request-Headers: authorization,content-type' \
        "$base/api/scan" 2>/dev/null | tr -d '\r' || true)
    status=$(printf '%s\n' "$headers" | sed -n '1s/^HTTP[^ ]* \([0-9]*\).*/\1/p')
    if [ "$status" = 204 ] && printf '%s\n' "$headers" | grep -qi "^access-control-allow-origin: $origin\$"; then
        pass "CORS preflight from $origin is allowed"
    else
        bad "CORS preflight from $origin gave ${status:-no answer} without its Access-Control-Allow-Origin (is PUBLIC_URL the frontend's address?)"
    fi
fi

if [ "$failed" = 0 ]; then echo "smoke: all good"; else echo "smoke: FAILED"; fi
exit "$failed"
