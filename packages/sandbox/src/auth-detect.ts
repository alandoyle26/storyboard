import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import type { AuthWallSignal } from "./types";

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  "dist",
  "build",
  "coverage",
]);

const CODE_EXT = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);

type Pattern = {
  kind: AuthWallSignal["kind"];
  re: RegExp;
  detail: string;
};

const PATTERNS: Pattern[] = [
  {
    kind: "nextauth",
    re: /\bgetServerSession\b/,
    detail: "NextAuth getServerSession usage",
  },
  {
    kind: "nextauth",
    re: /\bauth\(\)/,
    detail: "Auth.js auth() call",
  },
  {
    kind: "nextauth",
    re: /from\s+["']next-auth["']/,
    detail: "next-auth import",
  },
  {
    kind: "nextauth",
    re: /from\s+["']@?\/auth["']/,
    detail: "local auth module import",
  },
  {
    kind: "clerk",
    re: /@clerk\/(nextjs|backend|clerk-react)/,
    detail: "Clerk SDK import",
  },
  {
    kind: "clerk",
    re: /\b(auth|currentUser)\(\)/,
    detail: "Clerk-style auth()/currentUser() (heuristic)",
  },
  {
    kind: "middleware-login",
    re: /redirect\([^)]*["']\/(login|signin|sign-in|auth)["']/,
    detail: "Redirect toward a login path",
  },
];

function walkCodeFiles(dir: string, out: string[]): void {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      walkCodeFiles(full, out);
      continue;
    }
    if (!entry.isFile()) continue;
    const ext = entry.name.includes(".")
      ? entry.name.slice(entry.name.lastIndexOf("."))
      : "";
    if (CODE_EXT.has(ext)) out.push(full);
  }
}

/**
 * Detect common auth-wall patterns. v1: report signals only.
 * Session stubbing / cookie injection is a later step; callers should
 * screenshot login redirects and mark screens `blocked` when these fire.
 */
export function detectAuthWalls(repoRoot: string): AuthWallSignal[] {
  const files: string[] = [];
  walkCodeFiles(repoRoot, files);
  const signals: AuthWallSignal[] = [];
  const seen = new Set<string>();

  for (const file of files) {
    let text: string;
    try {
      if (statSync(file).size > 500_000) continue;
      text = readFileSync(file, "utf8");
    } catch {
      continue;
    }
    const rel = relative(repoRoot, file);
    for (const pattern of PATTERNS) {
      if (!pattern.re.test(text)) continue;
      const key = `${pattern.kind}:${rel}:${pattern.detail}`;
      if (seen.has(key)) continue;
      seen.add(key);
      signals.push({
        kind: pattern.kind,
        detail: pattern.detail,
        filePath: rel,
      });
    }
  }

  // Explicit middleware file check for login redirects.
  for (const name of ["middleware.ts", "middleware.js", "src/middleware.ts", "src/middleware.js"]) {
    const path = join(repoRoot, name);
    if (!existsSync(path)) continue;
    let text: string;
    try {
      text = readFileSync(path, "utf8");
    } catch {
      continue;
    }
    if (/\/(login|signin|sign-in|auth)\b/.test(text)) {
      const key = `middleware-login:${name}:login-path`;
      if (!seen.has(key)) {
        seen.add(key);
        signals.push({
          kind: "middleware-login",
          detail: "Middleware references a login/sign-in path",
          filePath: name,
        });
      }
    }
  }

  return signals;
}

/** True when the final URL looks like a login / sign-in wall. */
export function looksLikeAuthRedirect(
  requestedPath: string,
  finalUrl: string,
): boolean {
  let finalPath: string;
  try {
    finalPath = new URL(finalUrl).pathname;
  } catch {
    finalPath = finalUrl;
  }
  const loginish = /^\/(login|signin|sign-in|auth|api\/auth)(\/|$)/i;
  if (!loginish.test(finalPath)) return false;
  const req = requestedPath.split("?")[0] || "/";
  return req !== finalPath && !loginish.test(req);
}
