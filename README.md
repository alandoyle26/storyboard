# Storyboard

Connect a GitHub Next.js App Router repo and see it as a **storyboard**: real screenshots of each screen, linked by navigation paths discovered from the code.

- Flow graph = static analysis only (never AI-invented edges)
- Frames = Playwright screenshots of a sandboxed running app
- AI only for fixtures, stubs, captions, and frame names

## Stack (scaffold)

- Next.js App Router + TypeScript + Tailwind
- Auth.js (NextAuth v5) with GitHub provider
- Prisma + Postgres (`User`, `Project`, `Screen`, `Edge`)
- Room for `packages/analyzer` (Phase 2)

## Quick start

```bash
cp .env.example .env.local
# fill in AUTH_*, DATABASE_URL, and GitHub App fields
npm install
npx prisma generate
npx prisma db push   # or migrate when ready
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Stub routes:

| Path | Purpose |
| --- | --- |
| `/` | Landing |
| `/signin` | Auth.js GitHub sign-in |
| `/repos` | Repo picker (stub) |
| `/projects` | Imported projects (stub) |

## Environment

See [`.env.example`](./.env.example). Required for Phase 1:

| Variable | Purpose |
| --- | --- |
| `AUTH_SECRET` | Auth.js session secret (`openssl rand -base64 32`) |
| `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` | GitHub OAuth App for user sign-in |
| `DATABASE_URL` | Postgres connection string |
| `GITHUB_APP_ID` / `GITHUB_APP_CLIENT_ID` / `GITHUB_APP_CLIENT_SECRET` / `GITHUB_APP_PRIVATE_KEY` / `GITHUB_APP_SLUG` | GitHub App for per-repo read access |

## GitHub App setup (read-only)

1. Create a GitHub App: https://github.com/settings/apps/new
2. Permissions:
   - **Contents**: Read-only
   - **Metadata**: Read-only
   - No write permissions of any kind
3. Set the callback / setup URL to your app (local: `http://localhost:3000`).
4. After install, the user returns with `installation_id`. Store it on `Project`.
5. Repo listing uses `GET /installation/repositories` with a short-lived installation token.
6. Separately, create a GitHub **OAuth App** (or use the App’s user OAuth) for Auth.js sign-in; callback: `http://localhost:3000/api/auth/callback/github`.

## Monorepo note

`packages/analyzer` is reserved for the pure Phase 2 analyzer. Do not add network or DB access there.

## Phase status

Scaffold only. Next: finish Phase 1 (sign-in → install → pick repo → detect framework + commit SHA).
