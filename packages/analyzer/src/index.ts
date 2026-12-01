/**
 * Pure static analysis for Next.js App Router repos.
 * No network, no Prisma, no env secrets.
 *
 * Public API: `analyzeRepo(dir) => { screens, edges }`
 */

import { discoverEdges } from "./edges.js";
import { discoverRoutes } from "./routes.js";
import type { AnalyzeResult, AnalyzedScreen } from "./types.js";

export type {
  AnalyzedScreen,
  AnalyzedEdge,
  AnalyzedEdgeKind,
  AnalyzeResult,
  DiscoverRoutesResult,
} from "./types.js";

export {
  discoverRoutes,
  segmentsToPaths,
  indexableRoutes,
} from "./routes.js";
export {
  resolveHref,
  normalizeHref,
  matchRoutePattern,
  isExternalHref,
} from "./resolve-href.js";
export { discoverEdges, extractHrefExpression } from "./edges.js";
export { findAppDir, findMiddlewareFile } from "./find-app-dir.js";

const MIDDLEWARE_ROUTE = "__middleware__";

/**
 * Analyze a Next.js App Router repository directory.
 * Returns screens (pages, overlays, state variants) and navigation edges.
 */
export function analyzeRepo(dir: string): AnalyzeResult {
  const { screens, appDir, middlewareFile } = discoverRoutes(dir);

  const screensWithMiddleware: AnalyzedScreen[] = [...screens];
  if (middlewareFile) {
    const exists = screensWithMiddleware.some(
      (s) => s.routePath === MIDDLEWARE_ROUTE,
    );
    if (!exists) {
      screensWithMiddleware.push({
        routePath: MIDDLEWARE_ROUTE,
        filePath: middlewareFile,
        kind: "page",
      });
    }
  }

  const edges = discoverEdges({
    repoRoot: dir,
    screens: screensWithMiddleware,
    middlewareFile,
  });

  return {
    screens: screensWithMiddleware,
    edges,
    appDir,
  };
}
