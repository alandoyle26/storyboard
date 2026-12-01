"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { detectFramework } from "@/lib/framework";
import {
  cleanupRepoArchive,
  getRepoArchive,
} from "@/lib/github-app";
import { prisma } from "@/lib/prisma";

export type ImportRepoInput = {
  repoFullName: string;
  defaultBranch: string;
  installationId: string;
};

/**
 * Create (or reuse) a Project, pin commit SHA via getRepoArchive, detect framework.
 */
export async function importRepo(input: ImportRepoInput) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/signin");
  }

  const userId = session.user.id;
  const { repoFullName, defaultBranch, installationId } = input;

  if (!repoFullName || !installationId) {
    throw new Error("repoFullName and installationId are required");
  }

  let project = await prisma.project.findUnique({
    where: {
      userId_repoFullName: { userId, repoFullName },
    },
  });

  if (!project) {
    project = await prisma.project.create({
      data: {
        userId,
        repoFullName,
        defaultBranch: defaultBranch || "main",
        installationId,
        status: "detecting",
      },
    });
  } else {
    project = await prisma.project.update({
      where: { id: project.id },
      data: {
        defaultBranch: defaultBranch || project.defaultBranch,
        installationId,
        status: "detecting",
        error: null,
        framework: null,
        commitSha: null,
      },
    });
  }

  try {
    const archive = await getRepoArchive(project);
    const detection = await detectFramework(archive.repoRoot);

    project = await prisma.project.update({
      where: { id: project.id },
      data: {
        commitSha: archive.commitSha,
        framework: detection.framework,
        status: "imported",
        error:
          detection.framework === "unsupported" ? detection.reason : null,
      },
    });

    await cleanupRepoArchive(archive.extractDir);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to import repository";
    project = await prisma.project.update({
      where: { id: project.id },
      data: {
        status: "error",
        error: message,
      },
    });
  }

  revalidatePath("/projects");
  revalidatePath(`/projects/${project.id}`);
  redirect(`/projects/${project.id}`);
}

/** Phase 1 waitlist for non–Next App Router repos. */
export async function joinFrameworkWaitlist(projectId: string) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/signin");
  }

  const project = await prisma.project.findFirst({
    where: { id: projectId, userId: session.user.id },
  });

  if (!project) {
    throw new Error("Project not found");
  }

  await prisma.project.update({
    where: { id: project.id },
    data: {
      error: project.error
        ? `${project.error} · Waitlist requested`
        : "Waitlist requested for additional frameworks",
    },
  });

  revalidatePath(`/projects/${project.id}`);
}
