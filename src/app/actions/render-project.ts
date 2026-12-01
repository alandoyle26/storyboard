"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { runRenderProjectJob } from "@/lib/render-project";
import { prisma } from "@/lib/prisma";

/**
 * Server action / job entry: sandbox-render mapped screens and persist PNGs.
 */
export async function renderProject(projectId: string) {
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

  await runRenderProjectJob(prisma, project);

  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/map`);
  redirect(`/projects/${projectId}/map`);
}
