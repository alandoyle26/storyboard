/**
 * Playwright route policy: allow localhost / loopback; block or stub the rest.
 * Pure helpers — the actual `page.route` wiring lives in the sandbox runner.
 */

export type RouteDecision =
  | { action: "allow" }
  | { action: "block"; reason: string }
  | { action: "stub"; status: number; body: string; contentType: string };

function isLoopbackHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "host.docker.internal"
  );
}

/**
 * Decide how Playwright should handle a request URL while screenshotting.
 * Anything not localhost is blocked (or answered with an empty stub).
 */
export function decidePlaywrightRoute(
  requestUrl: string,
  opts: { stubNonLocalhost?: boolean } = {},
): RouteDecision {
  let parsed: URL;
  try {
    parsed = new URL(requestUrl);
  } catch {
    return { action: "block", reason: `Invalid URL: ${requestUrl}` };
  }

  if (parsed.protocol === "data:" || parsed.protocol === "blob:") {
    return { action: "allow" };
  }

  if (isLoopbackHost(parsed.hostname)) {
    return { action: "allow" };
  }

  if (opts.stubNonLocalhost) {
    return {
      action: "stub",
      status: 200,
      body: "{}",
      contentType: "application/json",
    };
  }

  return {
    action: "block",
    reason: `Non-localhost request blocked: ${parsed.origin}`,
  };
}

/** Serialize a decision for the in-container runner / tests. */
export function describeRouteDecision(decision: RouteDecision): string {
  if (decision.action === "allow") return "allow";
  if (decision.action === "block") return `block:${decision.reason}`;
  return `stub:${decision.status}`;
}
