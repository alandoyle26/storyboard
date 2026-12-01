#!/usr/bin/env bash
# Install deps with lifecycle scripts disabled. Fail clearly if scripts are required.
set -euo pipefail

REPO="${REPO_DIR:-/work/repo}"
OUT="${OUT_DIR:-/work/out}"
mkdir -p "$OUT"
cd "$REPO"

if [[ ! -f package.json ]]; then
  echo "install failed: package.json missing in $REPO" | tee "$OUT/install-error.txt"
  exit 1
fi

# Prefer lockfile-based install. Never run lifecycle scripts in v1.
PM="npm"
INSTALL_CMD=(npm ci --ignore-scripts)

if [[ -f pnpm-lock.yaml ]]; then
  PM="pnpm"
  if command -v pnpm >/dev/null 2>&1; then
    INSTALL_CMD=(pnpm install --frozen-lockfile --ignore-scripts)
  else
    echo "install failed: pnpm-lock.yaml present but pnpm is not available in the sandbox" | tee "$OUT/install-error.txt"
    exit 1
  fi
elif [[ -f yarn.lock ]]; then
  PM="yarn"
  if command -v yarn >/dev/null 2>&1; then
    INSTALL_CMD=(yarn install --frozen-lockfile --ignore-scripts)
  else
    echo "install failed: yarn.lock present but yarn is not available in the sandbox" | tee "$OUT/install-error.txt"
    exit 1
  fi
elif [[ ! -f package-lock.json ]]; then
  echo "install warning: no package-lock.json; falling back to npm install --ignore-scripts" | tee "$OUT/install-warning.txt"
  INSTALL_CMD=(npm install --ignore-scripts)
fi

echo "Using $PM: ${INSTALL_CMD[*]}"
set +e
"${INSTALL_CMD[@]}" 2>"$OUT/install-stderr.txt" | tee "$OUT/install-stdout.txt"
code=${PIPESTATUS[0]}
set -e

if [[ $code -ne 0 ]]; then
  {
    echo "install failed ($PM exit $code). Lifecycle scripts are disabled in v1 (--ignore-scripts)."
    echo "If the project requires postinstall/build scripts, that is unsupported for now."
    echo "---- stderr ----"
    cat "$OUT/install-stderr.txt" 2>/dev/null || true
  } | tee "$OUT/install-error.txt"
  exit "$code"
fi

echo "ok" > "$OUT/install-ok.txt"
echo "Install complete."
