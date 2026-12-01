import type { AnalyzedScreen } from "./types.js";

function stripQueryAndHash(href: string): string {
  const withoutHash = href.split("#")[0] ?? href;
  return withoutHash.split("?")[0] ?? withoutHash;
}

export function isExternalHref(href: string): boolean {
  return /^(https?:|mailto:|tel:|\/\/)/i.test(href);
}

/**
 * Normalize an in-app href to a pathname starting with `/`.
 * Relative paths are resolved against `fromRoute`'s directory.
 */
export function normalizeHref(href: string, fromRoute: string): string {
  let path = stripQueryAndHash(href.trim());
  if (!path) return fromRoute;

  if (!path.startsWith("/")) {
    const base =
      fromRoute === "/"
        ? ""
        : fromRoute.includes("/")
          ? fromRoute.slice(0, fromRoute.lastIndexOf("/"))
          : "";
    path = `${base}/${path}`.replace(/\/+/g, "/");
  }

  // Collapse ./ and ../
  const parts = path.split("/");
  const stack: string[] = [];
  for (const part of parts) {
    if (part === "" || part === ".") continue;
    if (part === "..") {
      stack.pop();
      continue;
    }
    stack.push(part);
  }
  return "/" + stack.join("/") || "/";
}

function segmentMatches(routeSeg: string, pathSeg: string): boolean {
  if (routeSeg.startsWith("[[...") && routeSeg.endsWith("]]")) {
    return true; // optional catch-all
  }
  if (routeSeg.startsWith("[...") && routeSeg.endsWith("]")) {
    return true; // catch-all
  }
  if (routeSeg.startsWith("[") && routeSeg.endsWith("]")) {
    return pathSeg.length > 0;
  }
  return routeSeg === pathSeg;
}

/**
 * Match a concrete or templated path against a route pattern like `/users/[id]`.
 */
export function matchRoutePattern(pattern: string, path: string): boolean {
  const patternParts = pattern === "/" ? [] : pattern.split("/").filter(Boolean);
  const pathParts = path === "/" ? [] : path.split("/").filter(Boolean);

  // Optional catch-all can match zero segments
  const last = patternParts[patternParts.length - 1];
  if (last && last.startsWith("[[...") && last.endsWith("]]")) {
    const prefix = patternParts.slice(0, -1);
    if (pathParts.length < prefix.length) return false;
    return prefix.every((seg, i) => segmentMatches(seg, pathParts[i]!));
  }

  if (last && last.startsWith("[...") && last.endsWith("]")) {
    const prefix = patternParts.slice(0, -1);
    if (pathParts.length < prefix.length + 1) return false;
    return prefix.every((seg, i) => segmentMatches(seg, pathParts[i]!));
  }

  if (patternParts.length !== pathParts.length) return false;
  return patternParts.every((seg, i) => segmentMatches(seg, pathParts[i]!));
}

export type ResolveResult =
  | { kind: "internal"; routePath: string }
  | { kind: "external"; routePath: null }
  | { kind: "unknown"; routePath: null };

/**
 * Resolve an href against known page/overlay screens.
 * Dynamic segments in the href (e.g. `/users/${id}` → `/users/:param`)
 * are matched as dynamic.
 */
export function resolveHref(
  href: string,
  fromRoute: string,
  screens: AnalyzedScreen[],
): ResolveResult {
  if (isExternalHref(href)) {
    return { kind: "external", routePath: null };
  }

  // Template literals may leave `:param` placeholders from extraction
  let normalized = normalizeHref(href, fromRoute);
  normalized = normalized.replace(/:([A-Za-z0-9_]+)/g, "[$1]");

  const candidates = screens.filter(
    (s) => s.kind === "page" || s.kind === "overlay",
  );

  // Exact match first
  const exact = candidates.find((s) => s.routePath === normalized);
  if (exact) {
    return { kind: "internal", routePath: exact.routePath };
  }

  // Pattern match (concrete path → dynamic route, or dynamic → dynamic)
  const matched = candidates.find((s) =>
    matchRoutePattern(s.routePath, normalized),
  );
  if (matched) {
    return { kind: "internal", routePath: matched.routePath };
  }

  // Also try matching when href itself is a pattern and equals a screen
  const asPattern = candidates.find((s) =>
    matchRoutePattern(normalized, s.routePath),
  );
  if (asPattern) {
    return { kind: "internal", routePath: asPattern.routePath };
  }

  return { kind: "unknown", routePath: null };
}
