import { readFile, mkdtemp, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { PrismaClient, RenderStatus } from "@prisma/client";
import {
  detectAuthWalls,
  generateEnvLocal,
  type SandboxJobOutput,
  type ScreenRenderResult,
} from "@storyboard/sandbox";
import {
  cleanupRepoArchive,
  getRepoArchive,
} from "@/lib/github-app";
import { isSandboxAvailable, runSandboxJob } from "@/lib/sandbox-runner";
import { storeScreenshotPng } from "@/lib/screenshot-storage";

export type RenderProjectResult = {
  projectId: string;
  okCount: number;
  failedCount: number;
  status: "rendered" | "partial" | "error";
  results: ScreenRenderResult[];
  authSignals: ReturnType<typeof detectAuthWalls>;
};

function toRenderStatus(status: string): RenderStatus {
  switch (status) {
    case "ok":
      return "ok";
    case "redirected":
      return "redirected";
    case "blocked":
      return "blocked";
    case "error":
      return "error";
    default:
      return "pending";
  }
}

async function loadResultsJson(outDir: string): Promise<SandboxJobOutput> {
  try {
    const raw = await readFile(join(outDir, "results.json"), "utf8");
    return JSON.parse(raw) as SandboxJobOutput;
  } catch {
    const installError = await readFile(join(outDir, "install-error.txt"), "utf8").catch(
      () => null,
    );
    const startError = await readFile(join(outDir, "start-error.txt"), "utf8").catch(
      () => null,
    );
    return {
      results: [],
      installError,
      appStartError: startError,
    };
  }
}

/**
 * Persist per-screen render outcomes and set project status to
 * `rendered` (all ok/redirected) or `partial` (mixed) or `error`.
 */
export async function saveRenderResultsToProject(
  prisma: PrismaClient,
  projectId: string,
  results: ScreenRenderResult[],
  opts: {
    fatalError?: string | null;
    outDir?: string;
  } = {},
): Promise<{ okCount: number; failedCount: number; status: "rendered" | "partial" | "error" }> {
  let okCount = 0;
  let failedCount = 0;

  for (const result of results) {
    let screenshotUrl: string | null = null;
    if (result.screenshotRelativePath && opts.outDir) {
      try {
        const bytes = await readFile(
          join(opts.outDir, result.screenshotRelativePath),
        );
        const stored = await storeScreenshotPng({
          projectId,
          screenId: result.screenId,
          bytes,
        });
        screenshotUrl = stored.url;
      } catch {
        // Keep render status even if storage fails; surface in renderError.
        if (!result.renderError) {
          result.renderError = "Screenshot captured but storage failed";
        }
      }
    }

    const isOk =
      result.renderStatus === "ok" || result.renderStatus === "redirected";
    if (isOk) okCount += 1;
    else failedCount += 1;

    await prisma.screen.updateMany({
      where: { id: result.screenId, projectId },
      data: {
        renderStatus: toRenderStatus(result.renderStatus),
        renderError: result.renderError,
        screenshotUrl,
      },
    });
  }

  let status: "rendered" | "partial" | "error";
  if (opts.fatalError && results.length === 0) {
    status = "error";
  } else if (failedCount === 0 && okCount > 0) {
    status = "rendered";
  } else if (okCount > 0) {
    status = "partial";
  } else if (results.length === 0) {
    status = "error";
  } else {
    status = "partial";
  }

  await prisma.project.update({
    where: { id: projectId },
    data: {
      status,
      error: opts.fatalError ?? null,
    },
  });

  return { okCount, failedCount, status };
}

/**
 * Download archive on the host (token stays here), run the Docker sandbox,
 * persist screenshot URLs + renderStatus, set project to rendered/partial.
 */
export async function runRenderProjectJob(
  prisma: PrismaClient,
  project: {
    id: string;
    installationId: string;
    repoFullName: string;
    defaultBranch: string;
    framework: string | null;
    status: string;
  },
): Promise<RenderProjectResult> {
  if (project.framework !== "next-app-router") {
    throw new Error("Project is not a Next.js App Router repository");
  }

  const screens = await prisma.screen.findMany({
    where: { projectId: project.id },
    select: { id: true, routePath: true, kind: true, filePath: true },
  });

  if (screens.length === 0) {
    throw new Error(
      "No screens to render. Run the map job first so routes exist.",
    );
  }

  const availability = await isSandboxAvailable();
  if (!availability.ok) {
    const message = `Sandbox unavailable: ${availability.reason}`;
    await prisma.project.update({
      where: { id: project.id },
      data: { status: "error", error: message },
    });
    throw new Error(message);
  }

  await prisma.project.update({
    where: { id: project.id },
    data: { status: "rendering", error: null },
  });

  let extractDir: string | null = null;
  let outDir: string | null = null;

  try {
    const archive = await getRepoArchive(project);
    extractDir = archive.extractDir;

    await prisma.project.update({
      where: { id: project.id },
      data: { commitSha: archive.commitSha },
    });

    // Pure helpers on the host copy (also re-run inside the container).
    const envPreview = generateEnvLocal(archive.repoRoot);
    const authSignals = detectAuthWalls(archive.repoRoot);

    outDir = await mkdtemp(join(tmpdir(), "storyboard-render-out-"));
    const job = {
      baseUrl: "http://127.0.0.1:3000",
      viewport: { width: 1280, height: 800 },
      settleMs: 500,
      screens: screens.map((s) => ({
        id: s.id,
        routePath: s.routePath,
        kind: s.kind,
        filePath: s.filePath,
      })),
      meta: {
        envKeyCount: envPreview.keys.length,
        authSignals,
      },
    };
    const jobPath = join(outDir, "job.json");
    await writeFile(jobPath, JSON.stringify(job, null, 2));

    const sandbox = await runSandboxJob({
      repoDir: archive.repoRoot,
      outDir,
      jobJsonPath: jobPath,
      timeoutSec: 300,
    });

    const output = await loadResultsJson(outDir);
    const fatalParts: string[] = [];
    if (output.installError) fatalParts.push(output.installError.trim());
    if (output.appStartError) fatalParts.push(output.appStartError.trim());
    if (sandbox.exitCode !== 0 && output.results.length === 0) {
      fatalParts.push(
        `Sandbox exited ${sandbox.exitCode}: ${sandbox.stderr.slice(-500) || sandbox.stdout.slice(-500)}`,
      );
    }

    const saved = await saveRenderResultsToProject(
      prisma,
      project.id,
      output.results,
      {
        fatalError: fatalParts.length ? fatalParts.join("\n") : null,
        outDir,
      },
    );

    return {
      projectId: project.id,
      okCount: saved.okCount,
      failedCount: saved.failedCount,
      status: saved.status,
      results: output.results,
      authSignals,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to render project";
    await prisma.project.update({
      where: { id: project.id },
      data: { status: "error", error: message },
    });
    throw error;
  } finally {
    if (extractDir) {
      await cleanupRepoArchive(extractDir);
    }
    if (outDir) {
      await rm(outDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }
}

/**
 * Offline/fixture render path for smoke tests without GitHub.
 * Runs the sandbox against a local directory and returns raw results
 * (does not touch Prisma).
 */
export async function runSandboxAgainstLocalRepo(opts: {
  repoDir: string;
  screens: { id: string; routePath: string; kind: "page" | "overlay" | "state" }[];
  outDir?: string;
}): Promise<{ outDir: string; output: SandboxJobOutput; exitCode: number }> {
  const availability = await isSandboxAvailable();
  if (!availability.ok) {
    throw new Error(`Sandbox unavailable: ${availability.reason}`);
  }

  const outDir =
    opts.outDir ?? (await mkdtemp(join(tmpdir(), "storyboard-smoke-out-")));
  const jobPath = join(outDir, "job.json");
  await writeFile(
    jobPath,
    JSON.stringify(
      {
        baseUrl: "http://127.0.0.1:3000",
        viewport: { width: 1280, height: 800 },
        settleMs: 500,
        screens: opts.screens,
      },
      null,
      2,
    ),
  );

  const sandbox = await runSandboxJob({
    repoDir: opts.repoDir,
    outDir,
    jobJsonPath: jobPath,
    timeoutSec: 300,
  });

  const output = await loadResultsJson(outDir);
  return { outDir, output, exitCode: sandbox.exitCode };
}
