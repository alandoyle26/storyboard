/**
 * Pure make-runnable helpers for Phase 3.
 * No Docker, no Prisma, no network, no host secrets.
 */

export type {
  ScreenRenderStatus,
  ScreenToRender,
  ScreenRenderResult,
  SandboxJobInput,
  SandboxJobOutput,
  AuthWallSignal,
} from "./types";

export {
  parseEnvExample,
  collectProcessEnvKeys,
  loadEnvExampleValues,
  placeholderForEnvKey,
  generateEnvLocal,
} from "./env";

export {
  defaultParamValue,
  resolveConcretePath,
  buildConcreteUrl,
  isScreenshotableRoute,
} from "./concrete-url";

export {
  detectAuthWalls,
  looksLikeAuthRedirect,
} from "./auth-detect";

export {
  decidePlaywrightRoute,
  describeRouteDecision,
  type RouteDecision,
} from "./route-policy";
