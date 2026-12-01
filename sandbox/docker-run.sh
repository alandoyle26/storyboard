#!/usr/bin/env bash
# Host-side sandbox launcher.
# - Never passes GitHub tokens into the container
# - Install phase: network on (npm registry); only npm ci --ignore-scripts
# - Job phase: --network none, read-only root FS, tmpfs, CPU/mem/time limits
# - Container is destroyed after the job (--rm)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
IMAGE="${STORYBOARD_SANDBOX_IMAGE:-storyboard-sandbox:local}"
REPO_HOST="${1:-}"
OUT_HOST="${2:-}"
JOB_JSON_HOST="${3:-}"

usage() {
  cat <<'EOF'
Usage: sandbox/docker-run.sh <repo-dir> <out-dir> [job.json]

Runs a locked-down render job against a local checkout (already downloaded
by the worker — do NOT mount credentials).

Environment:
  STORYBOARD_SANDBOX_IMAGE   Image tag (default: storyboard-sandbox:local)
  STORYBOARD_SANDBOX_CPUS    default 2
  STORYBOARD_SANDBOX_MEMORY  default 2g
  STORYBOARD_SANDBOX_TIMEOUT default 300 (seconds, hard kill)
EOF
}

if [[ -z "$REPO_HOST" || -z "$OUT_HOST" ]]; then
  usage
  exit 2
fi

if [[ ! -d "$REPO_HOST" ]]; then
  echo "Repo dir not found: $REPO_HOST" >&2
  exit 1
fi

mkdir -p "$OUT_HOST"
REPO_HOST="$(cd "$REPO_HOST" && pwd)"
OUT_HOST="$(cd "$OUT_HOST" && pwd)"

if [[ -n "$JOB_JSON_HOST" ]]; then
  JOB_JSON_HOST="$(cd "$(dirname "$JOB_JSON_HOST")" && pwd)/$(basename "$JOB_JSON_HOST")"
  if [[ "$JOB_JSON_HOST" != "$OUT_HOST/job.json" ]]; then
    cp "$JOB_JSON_HOST" "$OUT_HOST/job.json"
  fi
fi

CPUS="${STORYBOARD_SANDBOX_CPUS:-2}"
MEMORY="${STORYBOARD_SANDBOX_MEMORY:-2g}"
TIMEOUT="${STORYBOARD_SANDBOX_TIMEOUT:-300}"

# Scrub credential-like env when invoking docker.
SCRUB=(
  -e GITHUB_TOKEN= -e GH_TOKEN= -e GITHUB_APP_PRIVATE_KEY=
  -e GITHUB_APP_CLIENT_SECRET= -e AUTH_GITHUB_SECRET= -e AUTH_SECRET=
  -e DATABASE_URL= -e NPM_TOKEN= -e NODE_AUTH_TOKEN=
)

common=(
  --rm
  --user 1001:1001
  --cpus="$CPUS"
  --memory="$MEMORY"
  --workdir /work/repo
  -e REPO_DIR=/work/repo
  -e OUT_DIR=/work/out
  -e PORT=3000
  -e HOSTNAME=127.0.0.1
  -e NEXT_TELEMETRY_DISABLED=1
  -e npm_config_ignore_scripts=true
  -e NPM_CONFIG_IGNORE_SCRIPTS=true
  "${SCRUB[@]}"
  # Writable work areas only; repo is copied into a writable layer for install/build.
)

echo "==> Building image $IMAGE (if needed)"
docker build -t "$IMAGE" "$ROOT"

WORK="$(mktemp -d "${TMPDIR:-/tmp}/storyboard-sandbox-XXXXXX")"
cleanup() {
  # Files inside may be owned by sandbox uid 1001; never fail the job on cleanup.
  chmod -R a+rwX "$WORK" 2>/dev/null || true
  rm -rf "$WORK" 2>/dev/null || true
}
trap cleanup EXIT
JOB_EXIT=0

# Copy repo into a disposable workdir so install can write node_modules
# without giving the container write access to the caller's tree.
echo "==> Staging repo copy"
mkdir -p "$WORK/repo" "$WORK/out"
cp -a "$REPO_HOST/." "$WORK/repo/"
if [[ -f "$OUT_HOST/job.json" ]]; then
  cp "$OUT_HOST/job.json" "$WORK/out/job.json"
fi
# Container runs as uid 1001 — make staged dirs writable by sandbox user.
chmod -R a+rwX "$WORK/repo" "$WORK/out"
# Best-effort chown when running as root/sudo; ignore failure on plain user hosts.
chown -R 1001:1001 "$WORK/repo" "$WORK/out" 2>/dev/null || true

run_with_timeout() {
  # Soft timeout wrapper around docker (hard kill).
  local seconds="$1"
  shift
  if command -v timeout >/dev/null 2>&1; then
    timeout --signal=KILL "${seconds}s" "$@"
  else
    "$@"
  fi
}

echo "==> Install phase (network: bridge, npm registry only by command policy)"
# Network is enabled only for this phase. The sole package command is
# `npm ci --ignore-scripts` (see scripts/install.sh). No GitHub token is present.
set +e
run_with_timeout "$TIMEOUT" docker run \
  "${common[@]}" \
  --network bridge \
  -v "$WORK/repo:/work/repo:rw" \
  -v "$WORK/out:/work/out:rw" \
  "$IMAGE" \
  install
install_code=$?
set -e

if [[ $install_code -ne 0 ]]; then
  echo "Install failed (exit $install_code)" >&2
  cp -a "$WORK/out/." "$OUT_HOST/" 2>/dev/null || true
  if [[ ! -f "$OUT_HOST/install-error.txt" ]]; then
    echo "install failed with exit $install_code" > "$OUT_HOST/install-error.txt"
  fi
  JOB_EXIT=$install_code
  exit "$JOB_EXIT"
fi

echo "==> Job phase (network: none, read-only root, tmpfs /tmp)"
set +e
run_with_timeout "$TIMEOUT" docker run \
  "${common[@]}" \
  --network none \
  --read-only \
  --tmpfs /tmp:rw,exec,size=512m,uid=1001,gid=1001 \
  --tmpfs /home/sandbox:rw,exec,size=64m,uid=1001,gid=1001 \
  -v "$WORK/repo:/work/repo:rw" \
  -v "$WORK/out:/work/out:rw" \
  "$IMAGE" \
  job
job_code=$?
set -e

cp -a "$WORK/out/." "$OUT_HOST/" 2>/dev/null || true

if [[ $job_code -ne 0 ]]; then
  echo "Job failed (exit $job_code)" >&2
  if [[ ! -f "$OUT_HOST/results.json" ]]; then
    printf '%s\n' "{\"results\":[],\"appStartError\":\"sandbox job exited $job_code\",\"installError\":null}" > "$OUT_HOST/results.json"
  fi
  JOB_EXIT=$job_code
  exit "$JOB_EXIT"
fi

echo "==> Done. Results in $OUT_HOST"
exit 0
