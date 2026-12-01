import { readFile } from "node:fs/promises";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { localScreenshotPath } from "@/lib/local-screenshot";

type Params = Promise<{ id: string; screenId: string }>;

/**
 * Serve a locally stored screenshot PNG when the project is owned by the
 * signed-in user, or when the project is marked public for sharing.
 */
export async function GET(
  _request: Request,
  { params }: { params: Params },
) {
  const { id: projectId, screenId } = await params;

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, userId: true, isPublic: true },
  });

  if (!project) {
    return new NextResponse("Not found", { status: 404 });
  }

  if (!project.isPublic) {
    const session = await auth();
    if (!session?.user?.id || session.user.id !== project.userId) {
      return new NextResponse("Unauthorized", { status: 401 });
    }
  }

  const screen = await prisma.screen.findFirst({
    where: { id: screenId, projectId },
    select: { id: true, screenshotUrl: true },
  });

  if (!screen) {
    return new NextResponse("Not found", { status: 404 });
  }

  try {
    const filePath = localScreenshotPath({ projectId, screenId });
    const bytes = await readFile(filePath);
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return new NextResponse("Screenshot missing", { status: 404 });
  }
}
