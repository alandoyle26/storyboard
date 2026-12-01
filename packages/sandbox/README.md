# `@storyboard/sandbox`

Pure helpers for Phase 3 make-runnable / render prep:

- Env placeholder generation from `process.env.*` + `.env.example`
- Concrete URL resolution for dynamic App Router segments
- Auth-wall detection stubs (NextAuth, Clerk, middleware → login)
- Playwright route policy (localhost allow / non-localhost block)

No Docker, no Prisma, no network, no host secrets.

The Docker image and host runner live in `/sandbox` at the repo root.

```bash
npm run test -w @storyboard/sandbox
```
