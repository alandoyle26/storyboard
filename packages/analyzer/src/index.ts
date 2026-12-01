/**
 * Phase 2 placeholder.
 *
 * `analyzeRepo(dir)` will walk App Router pages and discover edges via
 * ts-morph. Keep this package pure: no network, no Prisma, no env secrets.
 */

export type AnalyzedScreen = {
  routePath: string;
  filePath: string;
  kind: "page" | "overlay" | "state";
};

export type AnalyzedEdge = {
  fromRoute: string;
  toRoute: string | null;
  kind: "link" | "redirect" | "form" | "middleware" | "external" | "unknown";
  sourceFile?: string;
  sourceLine?: number;
  label?: string;
};

export type AnalyzeResult = {
  screens: AnalyzedScreen[];
  edges: AnalyzedEdge[];
};

export function analyzeRepo(_dir: string): AnalyzeResult {
  // Implemented in Phase 2.
  return { screens: [], edges: [] };
}
