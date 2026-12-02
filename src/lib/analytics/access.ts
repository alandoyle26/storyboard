import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  isDemoAnalyticsProject,
  isMemoryAnalyticsMode,
} from "./store";

export type ProjectAccess = {
  id: string;
  userId: string;
  isPublic: boolean;
};

/**
 * Resolve project access for analytics endpoints.
 * Demo / memory mode skips Prisma so agents without DATABASE_URL still work.
 */
export async function resolveAnalyticsProject(
  projectId: string,
): Promise<ProjectAccess | null> {
  if (projectId === "demo-analytics" || isMemoryAnalyticsMode()) {
    return {
      id: projectId,
      userId: "demo-owner",
      isPublic: true,
    };
  }

  try {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, userId: true, isPublic: true },
    });
    if (project) return project;
    if (isDemoAnalyticsProject(projectId)) {
      return { id: projectId, userId: "demo-owner", isPublic: true };
    }
    return null;
  } catch {
    if (isDemoAnalyticsProject(projectId)) {
      return { id: projectId, userId: "demo-owner", isPublic: true };
    }
    return null;
  }
}

export async function canIngestAnalytics(
  project: ProjectAccess,
): Promise<boolean> {
  if (project.isPublic) return true;
  if (isDemoAnalyticsProject(project.id)) return true;
  const session = await auth();
  return Boolean(session?.user?.id && session.user.id === project.userId);
}

export async function canReadAnalytics(
  project: ProjectAccess,
): Promise<boolean> {
  if (isDemoAnalyticsProject(project.id)) return true;
  if (isMemoryAnalyticsMode()) return true;
  const session = await auth();
  return Boolean(session?.user?.id && session.user.id === project.userId);
}

export async function currentUserId(): Promise<string | null> {
  try {
    const session = await auth();
    return session?.user?.id ?? null;
  } catch {
    return null;
  }
}
