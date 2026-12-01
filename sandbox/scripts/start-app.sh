#!/usr/bin/env bash
# Build and start Next.js bound to loopback. Used under --network none.
set -euo pipefail

REPO="${REPO_DIR:-/work/repo}"
OUT="${OUT_DIR:-/work/out}"
PORT="${PORT:-3000}"
HOST="${HOSTNAME:-127.0.0.1}"
mkdir -p "$OUT"
cd "$REPO"

export PORT HOSTNAME="$HOST" HOST="$HOST"
export NEXT_TELEMETRY_DISABLED=1
# Job phase has no network — never let Next/npm try to fetch packages at build time.
export npm_config_offline=true
export NPM_CONFIG_OFFLINE=true

if [[ ! -d node_modules ]]; then
  echo "start failed: node_modules missing; run install first" | tee "$OUT/start-error.txt"
  exit 1
fi

# Prefer production start; fall back to next dev if build fails or times out.
# Builds must not reach the network (job phase uses --network none).
START_MODE="prod"
BUILD_TIMEOUT_SEC="${BUILD_TIMEOUT_SEC:-120}"
set +e
if command -v timeout >/dev/null 2>&1; then
  timeout --signal=KILL "${BUILD_TIMEOUT_SEC}s" \
    npx --no-install next build >"$OUT/build-stdout.txt" 2>"$OUT/build-stderr.txt"
  build_code=$?
else
  npx --no-install next build >"$OUT/build-stdout.txt" 2>"$OUT/build-stderr.txt"
  build_code=$?
fi
set -e

if [[ $build_code -ne 0 ]]; then
  echo "next build failed or timed out (exit $build_code); falling back to next dev" | tee "$OUT/build-fallback.txt"
  START_MODE="dev"
fi

if [[ "$START_MODE" == "prod" ]]; then
  npx --no-install next start --hostname "$HOST" --port "$PORT" \
    >"$OUT/app-stdout.txt" 2>"$OUT/app-stderr.txt" &
else
  npx --no-install next dev --hostname "$HOST" --port "$PORT" \
    >"$OUT/app-stdout.txt" 2>"$OUT/app-stderr.txt" &
fi
APP_PID=$!
echo "$APP_PID" > "$OUT/app.pid"
echo "$START_MODE" > "$OUT/start-mode.txt"

# Wait for port readiness (max ~90s).
ready=0
for _ in $(seq 1 90); do
  if ! kill -0 "$APP_PID" 2>/dev/null; then
    echo "start failed: next process exited early" | tee "$OUT/start-error.txt"
    cat "$OUT/app-stderr.txt" >> "$OUT/start-error.txt" || true
    exit 1
  fi
  if curl -sf "http://${HOST}:${PORT}/" >/dev/null 2>&1 \
    || curl -sf "http://${HOST}:${PORT}/index" >/dev/null 2>&1; then
    ready=1
    break
  fi
  # Any HTTP response (including 404/500) means the server is up.
  code=$(curl -s -o /dev/null -w "%{http_code}" "http://${HOST}:${PORT}/" || true)
  if [[ -n "$code" && "$code" != "000" ]]; then
    ready=1
    break
  fi
  sleep 1
done

if [[ "$ready" -ne 1 ]]; then
  echo "start failed: timed out waiting for http://${HOST}:${PORT}" | tee "$OUT/start-error.txt"
  cat "$OUT/app-stderr.txt" >> "$OUT/start-error.txt" || true
  kill "$APP_PID" 2>/dev/null || true
  exit 1
fi

echo "ok" > "$OUT/start-ok.txt"
echo "App listening on http://${HOST}:${PORT} (mode=$START_MODE, pid=$APP_PID)"

# If invoked as a standalone command, keep the process in foreground via wait.
if [[ "${START_WAIT:-0}" == "1" ]]; then
  wait "$APP_PID"
fi
