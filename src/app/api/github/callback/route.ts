import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

/**
 * GitHub App Setup URL target.
 * After install (or update), GitHub redirects here with:
 *   ?installation_id=...&setup_action=install|update
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const installationId = url.searchParams.get("installation_id");
  const setupAction = url.searchParams.get("setup_action");

  const session = await auth();
  if (!session?.user?.id) {
    const signIn = new URL("/signin", request.url);
    signIn.searchParams.set(
      "callbackUrl",
      `/api/github/callback?${url.searchParams.toString()}`,
    );
    return NextResponse.redirect(signIn);
  }

  if (!installationId) {
    const repos = new URL("/repos", request.url);
    repos.searchParams.set(
      "error",
      "GitHub did not return an installation_id. Re-run Connect GitHub.",
    );
    return NextResponse.redirect(repos);
  }

  await prisma.user.update({
    where: { id: session.user.id },
    data: { githubInstallationId: installationId },
  });

  const repos = new URL("/repos", request.url);
  if (setupAction) {
    repos.searchParams.set("setup", setupAction);
  }
  return NextResponse.redirect(repos);
}
