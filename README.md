# Storyboard

Connect a GitHub Next.js App Router repo and see it as a **storyboard**: real screenshots of each screen, linked by navigation paths discovered from the code.

- Flow graph = static analysis only (never AI-invented edges)
- Frames = Playwright screenshots of a sandboxed running app
- AI only for fixtures, stubs, captions, and frame names

## Stack

- Next.js App Router + TypeScript + Tailwind
- Auth.js (NextAuth v5) with GitHub provider (user session)
- GitHub App (read-only Contents + Metadata) for repo install / archive
- Prisma + Postgres (`User`, `Project`, `Screen`, `Edge`)
- `packages/analyzer` — pure Phase 2 static analysis (`analyzeRepo`)

## Quick start

```bash
cp .env.example .env.local
# fill in AUTH_*, DATABASE_URL, and GitHub App fields (see below)
npm install
npx prisma generate
npx prisma db push
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

| Path | Purpose |
| --- | --- |
| `/` | Landing |
| `/signin` | Auth.js GitHub sign-in |
| `/api/github/connect` | Start GitHub App install (“Connect GitHub”) |
| `/api/github/callback` | Setup URL target; stores `installation_id` on User |
| `/repos` | List installation repos + search; select to import |
| `/projects` | Imported projects |
| `/projects/[id]` | Import result: framework + pinned commit SHA; trigger map |
| `/projects/[id]/map` | Analyzer React Flow graph of routes + edges |
| `/projects/[id]/storyboard` | Infinite canvas storyboard viewer (Origami-inspired patches, + owner Analytics) |
| `/s/[id]` | Public read-only storyboard (when sharing is enabled) |
| `/demo/analytics` | DB-free analytics MVP demo (seeded views/paths) |

## Environment

See [`.env.example`](./.env.example). Do not commit real secrets.

| Variable | Purpose |
| --- | --- |
| `AUTH_SECRET` | Auth.js session secret (`openssl rand -base64 32`) |
| `AUTH_URL` / `NEXT_PUBLIC_APP_URL` | App origin (local: `http://localhost:3000`) |
| `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` | GitHub **OAuth App** for user sign-in |
| `DATABASE_URL` | Postgres connection string |
| `GITHUB_APP_ID` | GitHub App ID (integer) |
| `GITHUB_APP_CLIENT_ID` / `GITHUB_APP_CLIENT_SECRET` | App’s OAuth client credentials (from the App settings) |
| `GITHUB_APP_PRIVATE_KEY` | App private key PEM (generate & download once) |
| `GITHUB_APP_SLUG` | Public URL slug (`https://github.com/apps/<slug>`) |

---

## Exact setup Alan must do

### 1. Postgres

Provision a Postgres database (e.g. Supabase) and set `DATABASE_URL` in `.env.local`. Then:

```bash
npx prisma db push
```

### 2. GitHub OAuth App (Auth.js sign-in)

User sessions use a normal OAuth App (separate from the GitHub App install token flow).

1. Open https://github.com/settings/developers → **OAuth Apps** → **New OAuth App**
2. **Application name:** `Storyboard (local)` (or similar)
3. **Homepage URL:** `http://localhost:3000`
4. **Authorization callback URL:** `http://localhost:3000/api/auth/callback/github`
5. Create the app → copy **Client ID** → generate a **Client secret**
6. Set in `.env.local`:
   - `AUTH_GITHUB_ID=<Client ID>`
   - `AUTH_GITHUB_SECRET=<Client secret>`
7. Generate and set `AUTH_SECRET`:

```bash
openssl rand -base64 32
```

### 3. GitHub App (repo access — read-only)

1. Open https://github.com/settings/apps/new
2. **GitHub App name:** unique name (e.g. `Storyboard Local <yourname>`)
3. **Homepage URL:** `http://localhost:3000`
4. **Callback URL:** can match the OAuth callback or leave unused for Phase 1 install flow; user sign-in uses the OAuth App above
5. **Setup URL (optional) — enable this:** `http://localhost:3000/api/github/callback`  
   Check **Redirect on update** so permission changes also return `installation_id`
6. **Webhook:** uncheck **Active** for local Phase 1 (no webhook needed yet)
7. **Repository permissions:**
   - **Contents:** Read-only
   - **Metadata:** Read-only  
   - No other permissions. No write access of any kind.
8. **Where can this GitHub App be installed?** Only on this account (or Any account if you prefer)
9. Create the GitHub App
10. Note the **App ID** → `GITHUB_APP_ID`
11. Note the public page slug (`https://github.com/apps/<slug>`) → `GITHUB_APP_SLUG`
12. **Generate a private key** → download the `.pem` → paste into `GITHUB_APP_PRIVATE_KEY`  
    (In `.env.local` you can keep real newlines inside quotes, or a single line with `\n` escapes)
13. Under **Client secrets**, generate one → `GITHUB_APP_CLIENT_ID` (shown on the app page) and `GITHUB_APP_CLIENT_SECRET`

### 4. Smoke the Phase 1 loop

1. `npm run dev`
2. Sign in at `/signin`
3. **Connect GitHub** (home CTA or `/api/github/connect`) → install the App on an account/org and grant at least one repo
4. Land on `/repos` with repos listed; use search; **Select** a Next App Router repo
5. Land on `/projects/[id]` showing **framework** (`next-app-router` or `unsupported`) and **pinned commit SHA**

---

## Phase status

**Phase 1** (merged): sign-in → install → repo picker → Project row → `getRepoArchive` → framework detect → done UI.

**Phase 2** (merged): `@storyboard/analyzer` (`analyzeRepo`) → map job persists screens/edges → status `mapped` → `/projects/[id]/map` React Flow graph.

**Phase 3** (this branch): locked-down Docker sandbox + Playwright screenshots → `renderStatus` / `renderError` on each screen → project status `rendered` or `partial`.

**Blocked on Alan for live app smoke:** OAuth App + GitHub App secrets, Postgres (`DATABASE_URL`). No real secrets are committed.

## Monorepo note

- `packages/analyzer` — pure static analysis (no network/DB)
- `packages/sandbox` — pure make-runnable helpers (env placeholders, concrete URLs, auth detection, route policy)
- `sandbox/` — Docker image + `docker-run.sh` host launcher (never receives GitHub tokens)

```bash
npm run test:analyzer
npm run test:sandbox
```

### Run the render sandbox locally

```bash
# Build the image once
npm run sandbox:build
# or: docker build -t storyboard-sandbox:local ./sandbox

# Smoke against the tiny fixture (or any local Next App Router checkout)
mkdir -p /tmp/sb-out
cat > /tmp/sb-job.json <<'EOF'
{
  "baseUrl": "http://127.0.0.1:3000",
  "viewport": { "width": 1280, "height": 800 },
  "settleMs": 500,
  "screens": [
    { "id": "home", "routePath": "/", "kind": "page" },
    { "id": "about", "routePath": "/about", "kind": "page" },
    { "id": "user", "routePath": "/users/[id]", "kind": "page" }
  ]
}
EOF
./sandbox/docker-run.sh packages/sandbox/fixtures/tiny-app /tmp/sb-out /tmp/sb-job.json
# Results: /tmp/sb-out/results.json + /tmp/sb-out/screenshots/*.png
```

Against `alandoyle26/next-app` (App Router):

```bash
git clone https://github.com/alandoyle26/next-app.git /tmp/next-app
./sandbox/docker-run.sh /tmp/next-app /tmp/sb-out /tmp/sb-job.json
```
