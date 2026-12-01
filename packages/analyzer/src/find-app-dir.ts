import { existsSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

/** Locate App Router root: `app/` or `src/app/`. */
export function findAppDir(repoRoot: string): string | null {
  const candidates = [join(repoRoot, "app"), join(repoRoot, "src", "app")];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

/** Locate middleware at repo root or under `src/`. */
export function findMiddlewareFile(repoRoot: string): string | null {
  const names = [
    "middleware.ts",
    "middleware.js",
    "middleware.tsx",
    "middleware.jsx",
  ];
  const dirs = [repoRoot, join(repoRoot, "src")];
  for (const dir of dirs) {
    for (const name of names) {
      const full = join(dir, name);
      if (existsSync(full)) {
        return relative(repoRoot, full).split("\\").join("/");
      }
    }
  }
  return null;
}

export function walkFiles(
  dir: string,
  predicate: (name: string) => boolean,
): string[] {
  const out: string[] = [];
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".next") continue;
      out.push(...walkFiles(full, predicate));
    } else if (entry.isFile() && predicate(entry.name)) {
      out.push(full);
    }
  }
  return out;
}
