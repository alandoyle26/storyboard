import { access, readFile } from "node:fs/promises";
import { join } from "node:path";

export type FrameworkDetection = {
  framework: "next-app-router" | "unsupported";
  reason: string;
  hasNextDependency: boolean;
  hasAppDir: boolean;
};

async function pathExists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

/**
 * Detect whether `repoRoot` is a Next.js App Router project.
 * Requires `next` in package.json dependencies/devDependencies and an
 * `app/` or `src/app/` directory.
 */
export async function detectFramework(
  repoRoot: string,
): Promise<FrameworkDetection> {
  const packageJsonPath = join(repoRoot, "package.json");
  if (!(await pathExists(packageJsonPath))) {
    return {
      framework: "unsupported",
      reason: "No package.json at repository root",
      hasNextDependency: false,
      hasAppDir: false,
    };
  }

  let pkg: {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  try {
    pkg = JSON.parse(await readFile(packageJsonPath, "utf8")) as typeof pkg;
  } catch {
    return {
      framework: "unsupported",
      reason: "Could not parse package.json",
      hasNextDependency: false,
      hasAppDir: false,
    };
  }

  const hasNextDependency = Boolean(
    pkg.dependencies?.next || pkg.devDependencies?.next,
  );
  const hasAppDir =
    (await pathExists(join(repoRoot, "app"))) ||
    (await pathExists(join(repoRoot, "src", "app")));

  if (hasNextDependency && hasAppDir) {
    return {
      framework: "next-app-router",
      reason: "Found next dependency and App Router directory (app/ or src/app/)",
      hasNextDependency,
      hasAppDir,
    };
  }

  const missing: string[] = [];
  if (!hasNextDependency) missing.push("`next` in package.json");
  if (!hasAppDir) missing.push("`app/` or `src/app/` directory");

  return {
    framework: "unsupported",
    reason: `Not a Next.js App Router repo yet (missing ${missing.join(" and ")})`,
    hasNextDependency,
    hasAppDir,
  };
}
