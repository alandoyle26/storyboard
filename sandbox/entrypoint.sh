#!/usr/bin/env bash
# Container entrypoint. Never expects GitHub tokens or host secrets.
set -euo pipefail

export HOME="${HOME:-/home/sandbox}"
export NEXT_TELEMETRY_DISABLED=1
export npm_config_ignore_scripts=true
export NPM_CONFIG_IGNORE_SCRIPTS=true

# Scrub any accidentally-injected credentials (defense in depth).
unset GITHUB_TOKEN GH_TOKEN GITHUB_APP_PRIVATE_KEY GITHUB_APP_CLIENT_SECRET
unset AUTH_GITHUB_SECRET AUTH_SECRET DATABASE_URL AWS_SECRET_ACCESS_KEY
unset NPM_TOKEN NODE_AUTH_TOKEN

cmd="${1:-help}"
shift || true

case "$cmd" in
  install)
    exec /opt/storyboard/scripts/install.sh "$@"
    ;;
  prepare)
    exec node /opt/storyboard/scripts/prepare-env.mjs "$@"
    ;;
  start)
    exec /opt/storyboard/scripts/start-app.sh "$@"
    ;;
  screenshot)
    exec node /opt/storyboard/scripts/screenshot.mjs "$@"
    ;;
  job)
    exec /opt/storyboard/scripts/run-job.sh "$@"
    ;;
  help|--help|-h)
    cat <<'EOF'
Storyboard sandbox commands:
  install      npm ci --ignore-scripts in /work/repo (needs registry network)
  prepare      generate .env.local placeholders
  start        next build && next start (or next dev fallback)
  screenshot   Playwright loop using /work/out/job.json
  job          prepare → start → screenshot (app-run phase; no network)

Never pass GitHub tokens into this container.
EOF
    ;;
  *)
    echo "Unknown command: $cmd" >&2
    exit 2
    ;;
esac
