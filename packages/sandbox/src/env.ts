import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const PROCESS_ENV_RE = /process\.env\.([A-Z][A-Z0-9_]*)/g;
const PROCESS_ENV_BRACKET_RE = /process\.env\[\s*["']([A-Z][A-Z0-9_]*)["']\s*\]/g;

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  "dist",
  "build",
  "coverage",
  ".turbo",
]);

const CODE_EXT = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);

/** Safe deterministic placeholders — never real secrets. */
const KNOWN_PLACEHOLDERS: Record<string, string> = {
  NODE_ENV: "production",
  PORT: "3000",
  HOSTNAME: "127.0.0.1",
  NEXT_TELEMETRY_DISABLED: "1",
  DATABASE_URL: "postgresql://storyboard:storyboard@127.0.0.1:5432/storyboard_stub",
  DIRECT_URL: "postgresql://storyboard:storyboard@127.0.0.1:5432/storyboard_stub",
  NEXTAUTH_URL: "http://127.0.0.1:3000",
  AUTH_URL: "http://127.0.0.1:3000",
  NEXTAUTH_SECRET: "storyboard-sandbox-placeholder-secret-not-real",
  AUTH_SECRET: "storyboard-sandbox-placeholder-secret-not-real",
};

function walkFiles(dir: string, out: string[]): void {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.name.startsWith(".") && entry.name !== ".env.example") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      walkFiles(full, out);
      continue;
    }
    if (!entry.isFile()) continue;
    const lower = entry.name.toLowerCase();
    if (lower === ".env.example" || lower === ".env.sample") {
      out.push(full);
      continue;
    }
    const ext = lower.includes(".") ? lower.slice(lower.lastIndexOf(".")) : "";
    if (CODE_EXT.has(ext)) out.push(full);
  }
}

/** Parse KEY=VALUE lines from an .env.example-style file. */
export function parseEnvExample(contents: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const cleaned = line.startsWith("export ") ? line.slice(7).trim() : line;
    const eq = cleaned.indexOf("=");
    if (eq <= 0) continue;
    const key = cleaned.slice(0, eq).trim();
    if (!/^[A-Z][A-Z0-9_]*$/.test(key)) continue;
    let value = cleaned.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

/** Collect env var names referenced via process.env in source files. */
export function collectProcessEnvKeys(repoRoot: string): string[] {
  const files: string[] = [];
  walkFiles(repoRoot, files);
  const keys = new Set<string>();

  for (const file of files) {
    const base = file.split("/").pop() ?? "";
    if (base === ".env.example" || base === ".env.sample") continue;
    let text: string;
    try {
      const st = statSync(file);
      if (st.size > 1_000_000) continue;
      text = readFileSync(file, "utf8");
    } catch {
      continue;
    }
    for (const re of [PROCESS_ENV_RE, PROCESS_ENV_BRACKET_RE]) {
      re.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = re.exec(text)) !== null) {
        keys.add(match[1]);
      }
    }
  }

  return [...keys].sort();
}

/** Load key/value hints from .env.example or .env.sample if present. */
export function loadEnvExampleValues(repoRoot: string): Record<string, string> {
  const candidates = [".env.example", ".env.sample", "env.example"];
  for (const name of candidates) {
    const path = join(repoRoot, name);
    if (!existsSync(path)) continue;
    try {
      return parseEnvExample(readFileSync(path, "utf8"));
    } catch {
      continue;
    }
  }
  return {};
}

export function placeholderForEnvKey(
  key: string,
  exampleValue?: string,
): string {
  if (KNOWN_PLACEHOLDERS[key] !== undefined) {
    return KNOWN_PLACEHOLDERS[key];
  }
  if (exampleValue !== undefined && exampleValue !== "") {
    // Keep non-secret-looking example values; scrub anything that looks like a token.
    const lower = exampleValue.toLowerCase();
    if (
      lower.includes("sk-") ||
      lower.includes("ghp_") ||
      lower.includes("ghs_") ||
      lower.includes("secret") ||
      lower.includes("password") ||
      lower.includes("token")
    ) {
      return `storyboard-placeholder-${key.toLowerCase()}`;
    }
    return exampleValue;
  }
  if (key.endsWith("_URL") || key.endsWith("_URI") || key.includes("BASE_URL")) {
    return "http://127.0.0.1:3999";
  }
  if (key.endsWith("_PORT")) return "3999";
  return `storyboard-placeholder-${key.toLowerCase()}`;
}

/**
 * Build a dummy `.env.local` body from process.env references + .env.example.
 * Never copies real host secrets — only placeholders.
 */
export function generateEnvLocal(repoRoot: string): {
  content: string;
  keys: string[];
  sources: { examplePath: string | null; processEnvCount: number };
} {
  const example = loadEnvExampleValues(repoRoot);
  const fromCode = collectProcessEnvKeys(repoRoot);
  const keys = new Set<string>([...Object.keys(example), ...fromCode]);

  // Always set a few Next.js-friendly defaults.
  keys.add("NODE_ENV");
  keys.add("NEXT_TELEMETRY_DISABLED");
  keys.add("PORT");
  keys.add("HOSTNAME");

  const sorted = [...keys].sort();
  const lines = [
    "# Generated by Storyboard sandbox — placeholder values only.",
    "# No host secrets or GitHub tokens are included.",
    "",
  ];
  for (const key of sorted) {
    lines.push(`${key}=${placeholderForEnvKey(key, example[key])}`);
  }

  const examplePath = [".env.example", ".env.sample", "env.example"]
    .map((n) => join(repoRoot, n))
    .find((p) => existsSync(p));

  return {
    content: lines.join("\n") + "\n",
    keys: sorted,
    sources: {
      examplePath: examplePath ? relative(repoRoot, examplePath) : null,
      processEnvCount: fromCode.length,
    },
  };
}
