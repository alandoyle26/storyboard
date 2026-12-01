/** Screen discovered from App Router filesystem. */
export type AnalyzedScreen = {
  routePath: string;
  filePath: string;
  kind: "page" | "overlay" | "state";
  /** Parent layout.tsx files (repo-relative), nearest last. */
  layoutFiles?: string[];
  /** For state variants: loading | error | not-found */
  stateType?: "loading" | "error" | "not-found";
  /** For state/overlay: the URL path of the related page when known. */
  parentRoutePath?: string;
};

export type AnalyzedEdgeKind =
  | "link"
  | "redirect"
  | "form"
  | "middleware"
  | "external"
  | "unknown";

/** Navigation edge discovered via static analysis. */
export type AnalyzedEdge = {
  fromRoute: string;
  toRoute: string | null;
  kind: AnalyzedEdgeKind;
  /** Raw href / target before resolution. */
  rawTarget?: string;
  sourceFile?: string;
  sourceLine?: number;
  label?: string;
};

export type AnalyzeResult = {
  screens: AnalyzedScreen[];
  edges: AnalyzedEdge[];
  /** Absolute path to app/ or src/app/. */
  appDir: string | null;
};

export type DiscoverRoutesResult = {
  screens: AnalyzedScreen[];
  appDir: string | null;
  /** Repo-relative path to middleware.ts/js if present. */
  middlewareFile: string | null;
};
