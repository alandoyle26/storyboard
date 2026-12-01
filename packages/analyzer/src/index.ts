/**
 * Pure static analysis for Next.js App Router repos.
 * No network, no Prisma, no env secrets.
 *
 * Public API: `analyzeRepo(dir) => { screens, edges }`
 */

import { discoverEdges } from "./edges";
import { discoverRoutes } from "./routes";
import type { AnalyzeResult, AnalyzedScreen } from "./types";

export type {
  AnalyzedScreen,
  AnalyzedEdge,
  AnalyzedEdgeKind,
  AnalyzeResult,
  DiscoverRoutesResult,
} from "./types";

export {
  discoverRoutes,
  segmentsToPaths,
  indexableRoutes,
} from "./routes";
export {
  resolveHref,
  normalizeHref,
  matchRoutePattern,
  isExternalHref,
} from "./resolve-href";
export { discoverEdges, extractHrefExpression } from "./edges";
export { findAppDir, findMiddlewareFile } from "./find-app-dir";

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
