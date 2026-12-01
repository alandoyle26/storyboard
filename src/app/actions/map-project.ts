"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { runMapProjectJob } from "@/lib/map-project";
import { prisma } from "@/lib/prisma";

/**
 * Server action / job entry: analyze the project's archive and persist the map.
 */
export async function mapProject(projectId: string) {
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

  await runMapProjectJob(prisma, project);

  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/map`);
  redirect(`/projects/${projectId}/map`);
}
