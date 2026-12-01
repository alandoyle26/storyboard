import { relative, sep } from "node:path";
import {
  findAppDir,
  findMiddlewareFile,
  walkFiles,
} from "./find-app-dir.js";
import type { AnalyzedScreen, DiscoverRoutesResult } from "./types.js";

const PAGE_RE = /^page\.(tsx|ts|jsx|js)$/;
const LAYOUT_RE = /^layout\.(tsx|ts|jsx|js)$/;
const LOADING_RE = /^loading\.(tsx|ts|jsx|js)$/;
const ERROR_RE = /^error\.(tsx|ts|jsx|js)$/;
const NOT_FOUND_RE = /^not-found\.(tsx|ts|jsx|js)$/;

const SPECIAL_FILES = [
  { re: LOADING_RE, stateType: "loading" as const },
  { re: ERROR_RE, stateType: "error" as const },
  { re: NOT_FOUND_RE, stateType: "not-found" as const },
];

function toPosix(path: string): string {
  return path.split(sep).join("/");
}

function isRouteGroup(segment: string): boolean {
  return (
    segment.startsWith("(") &&
    segment.endsWith(")") &&
    !/^\(\.{1,4}\)/.test(segment)
  );
}

function isParallelSegment(segment: string): boolean {
  return segment.startsWith("@");
}

function isInterceptSegment(segment: string): boolean {
  return /^\(\.{1,4}\)/.test(segment);
}

export type PathParts = {
  /** URL path for normal pages (groups + parallel slots stripped). */
  urlPath: string;
  /** True if any intercept or parallel segment was present. */
  isOverlay: boolean;
  /** Display path keeping overlay markers for uniqueness. */
  overlayPath: string;
};

/**
 * Convert filesystem segments under `app/` into URL / overlay paths.
 * Route groups `(marketing)` are stripped from the URL.
 * Parallel `@slot` and intercept `(.)x` mark overlays.
 */
export function segmentsToPaths(segments: string[]): PathParts {
  const urlParts: string[] = [];
  const overlayParts: string[] = [];
  let isOverlay = false;

  for (const segment of segments) {
    if (isRouteGroup(segment)) {
      continue;
    }
    if (isParallelSegment(segment)) {
      isOverlay = true;
      overlayParts.push(segment);
      continue;
    }
    if (isInterceptSegment(segment)) {
      isOverlay = true;
      overlayParts.push(segment);
      const stripped = segment.replace(/^\(\.{1,4}\)/, "");
      if (stripped) urlParts.push(stripped);
      continue;
    }
    urlParts.push(segment);
    overlayParts.push(segment);
  }

  const joinPath = (parts: string[]) => {
    if (parts.length === 0) return "/";
    return `/${parts.join("/")}`.replace(/\/+$/, "") || "/";
  };

  return {
    urlPath: joinPath(urlParts),
    isOverlay,
    overlayPath: joinPath(overlayParts),
  };
}

function dirSegments(appDir: string, filePath: string): string[] {
  const rel = toPosix(relative(appDir, filePath));
  const parts = rel.split("/");
  parts.pop();
  return parts.filter(Boolean);
}

/**
 * Walk App Router tree and collect pages, overlays, and state variants.
 * `layout.tsx` files are attached as parent context, not screens.
 */
export function discoverRoutes(repoRoot: string): DiscoverRoutesResult {
  const appDir = findAppDir(repoRoot);
  const middlewareFile = findMiddlewareFile(repoRoot);

  if (!appDir) {
    return { screens: [], appDir: null, middlewareFile };
  }

  const allFiles = walkFiles(appDir, () => true);
  const layoutsByDir = new Map<string, string>();

  for (const file of allFiles) {
    const base = file.split(sep).pop() ?? "";
    if (LAYOUT_RE.test(base)) {
      const dir = toPosix(
        relative(appDir, file).split("/").slice(0, -1).join("/"),
      );
      layoutsByDir.set(dir, toPosix(relative(repoRoot, file)));
    }
  }

  function layoutsForSegments(segments: string[]): string[] {
    const result: string[] = [];
    const rootLayout = layoutsByDir.get("");
    if (rootLayout) result.push(rootLayout);

    const acc: string[] = [];
    for (const segment of segments) {
      acc.push(segment);
      const layout = layoutsByDir.get(acc.join("/"));
      if (layout) result.push(layout);
    }
    return result;
  }

  const screens: AnalyzedScreen[] = [];
  const pageUrlByDir = new Map<string, string>();

  for (const file of allFiles) {
    const base = file.split(sep).pop() ?? "";
    if (!PAGE_RE.test(base)) continue;

    const segments = dirSegments(appDir, file);
    const paths = segmentsToPaths(segments);
    const filePath = toPosix(relative(repoRoot, file));
    const layoutFiles = layoutsForSegments(segments);

    if (paths.isOverlay) {
      screens.push({
        routePath: paths.overlayPath,
        filePath,
        kind: "overlay",
        layoutFiles,
        parentRoutePath: paths.urlPath,
      });
    } else {
      screens.push({
        routePath: paths.urlPath,
        filePath,
        kind: "page",
        layoutFiles,
      });
      pageUrlByDir.set(toPosix(segments.join("/")), paths.urlPath);
    }
  }

  for (const file of allFiles) {
    const base = file.split(sep).pop() ?? "";
    const special = SPECIAL_FILES.find((s) => s.re.test(base));
    if (!special) continue;

    const segments = dirSegments(appDir, file);
    const paths = segmentsToPaths(segments);
    const filePath = toPosix(relative(repoRoot, file));
    const layoutFiles = layoutsForSegments(segments);
    const dirKey = toPosix(segments.join("/"));
    const parentRoutePath = pageUrlByDir.get(dirKey) ?? paths.urlPath;
    const routePath = `${parentRoutePath}~${special.stateType}`;

    screens.push({
      routePath,
      filePath,
      kind: "state",
      stateType: special.stateType,
      parentRoutePath,
      layoutFiles,
    });
  }

  screens.sort((a, b) => a.routePath.localeCompare(b.routePath));

  return { screens, appDir, middlewareFile };
}

/** Page (and overlay) routes usable as edge targets. */
export function indexableRoutes(screens: AnalyzedScreen[]): AnalyzedScreen[] {
  return screens.filter((s) => s.kind === "page" || s.kind === "overlay");
}
