/** Render outcome for a single screen (matches Prisma RenderStatus). */
export type ScreenRenderStatus = "pending" | "ok" | "redirected" | "error" | "blocked";

export type ScreenToRender = {
  id: string;
  routePath: string;
  kind: "page" | "overlay" | "state";
  filePath?: string;
};

export type ScreenRenderResult = {
  screenId: string;
  routePath: string;
  concreteUrl: string;
  renderStatus: ScreenRenderStatus;
  renderError: string | null;
  /** Relative path under the job output dir, e.g. screenshots/<id>.png */
  screenshotRelativePath: string | null;
  finalUrl?: string;
  httpStatus?: number;
};

export type SandboxJobInput = {
  screens: ScreenToRender[];
  /** App origin inside the container, e.g. http://127.0.0.1:3000 */
  baseUrl: string;
  viewport: { width: number; height: number };
  /** Settle delay after networkidle, ms */
  settleMs: number;
};

export type SandboxJobOutput = {
  results: ScreenRenderResult[];
  appStartError: string | null;
  installError: string | null;
};

export type AuthWallSignal = {
  kind: "nextauth" | "clerk" | "middleware-login" | "unknown";
  detail: string;
  filePath: string;
};
