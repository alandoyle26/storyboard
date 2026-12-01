import { analyzeRepo, type AnalyzeResult } from "@storyboard/analyzer";
import type { EdgeKind, PrismaClient, ScreenKind } from "@prisma/client";
import {
  cleanupRepoArchive,
  getRepoArchive,
} from "@/lib/github-app";

export type MapProjectResult = {
  projectId: string;
  screenCount: number;
  edgeCount: number;
  analysis: AnalyzeResult;
};

function toScreenKind(kind: string): ScreenKind {
  if (kind === "overlay") return "overlay";
  if (kind === "state") return "state";
  return "page";
}

function toEdgeKind(kind: string): EdgeKind {
  switch (kind) {
    case "redirect":
      return "redirect";
    case "form":
      return "form";
    case "middleware":
      return "middleware";
    case "external":
      return "external";
    case "unknown":
      return "unknown";
    default:
      return "link";
  }
}

/**
 * Persist analyzer output for a project. Replaces prior screens/edges.
 * Sets project status to `mapped` on success.
 */
export async function saveAnalysisToProject(
  prisma: PrismaClient,
  projectId: string,
  analysis: AnalyzeResult,
): Promise<{ screenCount: number; edgeCount: number }> {
  await prisma.$transaction(async (tx) => {
    await tx.edge.deleteMany({ where: { projectId } });
    await tx.screen.deleteMany({ where: { projectId } });

    if (analysis.screens.length > 0) {
      await tx.screen.createMany({
        data: analysis.screens.map((screen) => ({
          projectId,
          routePath: screen.routePath,
          filePath: screen.filePath,
          kind: toScreenKind(screen.kind),
          title: screen.routePath,
        })),
      });
    }

    const screens = await tx.screen.findMany({
      where: { projectId },
      select: { id: true, routePath: true },
    });
    const byRoute = new Map(screens.map((s) => [s.routePath, s.id]));

    const edgeRows = analysis.edges
      .map((edge) => {
        const fromScreenId = byRoute.get(edge.fromRoute);
        if (!fromScreenId) return null;
        const toScreenId = edge.toRoute ? byRoute.get(edge.toRoute) ?? null : null;
        return {
          projectId,
          fromScreenId,
          toScreenId,
          kind: toEdgeKind(edge.kind),
          label: edge.label ?? edge.rawTarget ?? null,
          sourceFile: edge.sourceFile ?? null,
          sourceLine: edge.sourceLine ?? null,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    if (edgeRows.length > 0) {
      await tx.edge.createMany({ data: edgeRows });
    }

    await tx.project.update({
      where: { id: projectId },
      data: {
        status: "mapped",
        error: null,
      },
    });
  });

  return {
    screenCount: analysis.screens.length,
    edgeCount: analysis.edges.length,
  };
}

/**
 * Download the pinned archive, run `analyzeRepo`, save screens/edges, set `mapped`.
 */
export async function runMapProjectJob(
  prisma: PrismaClient,
  project: {
    id: string;
    installationId: string;
    repoFullName: string;
    defaultBranch: string;
    framework: string | null;
  },
): Promise<MapProjectResult> {
  if (project.framework !== "next-app-router") {
    throw new Error("Project is not a Next.js App Router repository");
  }

  await prisma.project.update({
    where: { id: project.id },
    data: { status: "detecting", error: null },
  });

  let extractDir: string | null = null;
  try {
    const archive = await getRepoArchive(project);
    extractDir = archive.extractDir;

    await prisma.project.update({
      where: { id: project.id },
      data: { commitSha: archive.commitSha },
    });

    const analysis = analyzeRepo(archive.repoRoot);
    const saved = await saveAnalysisToProject(prisma, project.id, analysis);

    return {
      projectId: project.id,
      screenCount: saved.screenCount,
      edgeCount: saved.edgeCount,
      analysis,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to map repository";
    await prisma.project.update({
      where: { id: project.id },
      data: { status: "error", error: message },
    });
    throw error;
  } finally {
    if (extractDir) {
      await cleanupRepoArchive(extractDir);
    }
  }
}
