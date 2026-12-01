# Storyboard render sandbox

Locked-down Docker environment for installing, starting, and screenshotting
untrusted Next.js App Router repos (Phase 3).

## Guarantees

| Control | How |
| --- | --- |
| Non-root | Container user `sandbox` (uid 1001) |
| Read-only root FS | `--read-only` on the app/job phase; writable mounts only for `/work/repo`, `/work/out`, and tmpfs `/tmp` |
| CPU / memory / time | `--cpus=2`, `--memory=2g`, hard kill after 300s (override via env) |
| Network during install | Bridge network; **only** `npm ci --ignore-scripts` (or lockfile equivalent) is run |
| Network during app run | `--network none` (Playwright ↔ Next on localhost inside the container) |
| No GitHub token | Host runner never forwards `GITHUB_*` / `GH_TOKEN` / `AUTH_*` / `DATABASE_URL` |
| Lifecycle scripts | Disabled (`--ignore-scripts`); fail with a clear reason if install needs them |
| Destroy after job | `docker run --rm` + host temp dir cleanup |

## Build & run locally

```bash
# From repo root
docker build -t storyboard-sandbox:local ./sandbox

# Prepare a job.json (list of screens) and an empty out dir
mkdir -p /tmp/sb-out
cat > /tmp/sb-out/job.json <<'EOF'
{
  "baseUrl": "http://127.0.0.1:3000",
  "viewport": { "width": 1280, "height": 800 },
  "settleMs": 500,
  "screens": [
    { "id": "home", "routePath": "/", "kind": "page" }
  ]
}
EOF

# Point at any local Next App Router checkout (already downloaded — no tokens)
./sandbox/docker-run.sh /path/to/next-app /tmp/sb-out /tmp/sb-out/job.json
```

Outputs:

- `results.json` — per-screen `renderStatus` / `renderError` / screenshot path
- `screenshots/*.png`
- `install-error.txt` / `start-error.txt` on failure (human-readable reasons)

## Host integration

The Storyboard app job `runRenderProjectJob` downloads the GitHub tarball on the
**host/worker**, writes `job.json`, then invokes `sandbox/docker-run.sh`. The
installation token never enters the container.
