/**
 * Resolve App Router route patterns to concrete URLs for Playwright.
 * Dynamic segments get boring deterministic fixture values.
 */

const DYNAMIC = /^\[(\.\.\.)?([^\]]+)\]$/;
const OPTIONAL_CATCHALL = /^\[\[(\.\.\.)?([^\]]+)\]\]$/;

/** Default filler values for common param names. */
const NAMED_DEFAULTS: Record<string, string> = {
  id: "1",
  slug: "example",
  uuid: "00000000-0000-4000-8000-000000000001",
  userId: "1",
  orgId: "1",
  teamId: "1",
  projectId: "1",
};

export function defaultParamValue(paramName: string): string {
  if (NAMED_DEFAULTS[paramName]) return NAMED_DEFAULTS[paramName];
  const lower = paramName.toLowerCase();
  if (lower === "id" || lower.endsWith("id")) return "1";
  if (lower.includes("slug") || lower.includes("name")) return "example";
  return "example";
}

/**
 * Turn a route pattern like `/users/[id]/posts/[[...slug]]` into `/users/1/posts/example`.
 * State / overlay synthetic paths (e.g. `/__loading`) are left alone if they
 * don't look like URL paths with brackets.
 */
export function resolveConcretePath(
  routePath: string,
  overrides: Record<string, string> = {},
): string {
  if (!routePath || routePath === "/") return "/";

  // Synthetic analyzer routes that are not navigable pages.
  if (routePath.startsWith("/__") || routePath === "__middleware__") {
    return routePath;
  }

  const raw = routePath.startsWith("/") ? routePath : `/${routePath}`;
  const parts = raw.split("/").filter(Boolean);
  const out: string[] = [];

  for (const part of parts) {
    const optional = part.match(OPTIONAL_CATCHALL);
    if (optional) {
      const name = optional[2];
      const value = overrides[name] ?? defaultParamValue(name);
      // Optional catch-all: include a single segment for a concrete page.
      out.push(value);
      continue;
    }
    const dyn = part.match(DYNAMIC);
    if (dyn) {
      const isCatchAll = Boolean(dyn[1]);
      const name = dyn[2];
      const value = overrides[name] ?? defaultParamValue(name);
      if (isCatchAll) {
        out.push(value);
      } else {
        out.push(value);
      }
      continue;
    }
    out.push(part);
  }

  return "/" + out.join("/");
}

export function buildConcreteUrl(
  baseUrl: string,
  routePath: string,
  overrides: Record<string, string> = {},
): string {
  const base = baseUrl.replace(/\/$/, "");
  const path = resolveConcretePath(routePath, overrides);
  if (path.startsWith("/__") || path === "__middleware__") {
    return `${base}/`;
  }
  return `${base}${path === "/" ? "/" : path}`;
}

/** Skip screens that should not be navigated as pages in v1. */
export function isScreenshotableRoute(
  routePath: string,
  kind: "page" | "overlay" | "state",
): { ok: true } | { ok: false; reason: string } {
  if (routePath === "__middleware__") {
    return { ok: false, reason: "Middleware is not a navigable screen" };
  }
  if (kind === "state") {
    return {
      ok: false,
      reason: "State variants (loading/error/not-found) are skipped in v1 screenshots",
    };
  }
  if (kind === "overlay") {
    return {
      ok: false,
      reason: "Overlay/intercepting routes are skipped in v1 screenshots",
    };
  }
  return { ok: true };
}
