"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function setProjectPublic(
  projectId: string,
  isPublic: boolean,
): Promise<{ ok: true; isPublic: boolean } | { ok: false; error: string }> {
  const { user } = await requireUser();

  const project = await prisma.project.findFirst({
    where: { id: projectId, userId: user.id },
    select: { id: true },
  });

  if (!project) {
    return { ok: false, error: "Project not found" };
  }

  await prisma.project.update({
    where: { id: projectId },
    data: { isPublic },
  });

  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/storyboard`);
  revalidatePath(`/s/${projectId}`);

  return { ok: true, isPublic };
}
