# `@storyboard/analyzer`

Pure static analysis for Next.js App Router repos (Phase 2).

```ts
import { analyzeRepo } from "@storyboard/analyzer";

const { screens, edges } = analyzeRepo("/path/to/extracted/repo");
```

## Rules

- No network, no database, no env secrets
- Screens come from the filesystem (`page.tsx`, overlays, loading/error/not-found)
- Edges come from `ts-morph` (Link, `<a>`, `router.push/replace`, `redirect`, form actions, middleware)
- Layouts are parent context only (not screens)

## Fixtures

Vendored under `fixtures/`:

| Fixture | Covers |
| --- | --- |
| `basic-app` | pages, Link/`<a>`, nested imports, external |
| `dynamic-groups` | route groups, dynamic/catch-all, state variants |
| `overlays` | `src/app`, parallel + intercepting overlays |
| `navigation-patterns` | router, redirect, forms, middleware |

```bash
npm run test -w @storyboard/analyzer
```
