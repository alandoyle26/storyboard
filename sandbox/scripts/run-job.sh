#!/usr/bin/env bash
# Full app-run phase inside the container: prepare env → start app → screenshots.
# Intended to run with --network none (localhost only).
set -euo pipefail

REPO="${REPO_DIR:-/work/repo}"
OUT="${OUT_DIR:-/work/out}"
mkdir -p "$OUT"

cleanup() {
  if [[ -f "$OUT/app.pid" ]]; then
    kill "$(cat "$OUT/app.pid")" 2>/dev/null || true
  fi
}
trap cleanup EXIT

node /opt/storyboard/scripts/prepare-env.mjs

# start-app launches in background and returns when ready
 /opt/storyboard/scripts/start-app.sh

node /opt/storyboard/scripts/screenshot.mjs

echo "job complete" | tee "$OUT/job-ok.txt"
