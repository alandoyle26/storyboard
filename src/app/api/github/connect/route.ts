import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getConnectGitHubUrl } from "@/lib/github-app";

/**
 * "Connect GitHub" — send the signed-in user to the GitHub App installation page.
 * Configure the App's Setup URL to /api/github/callback (see README).
 */
export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    const signIn = new URL("/signin", request.url);
    signIn.searchParams.set("callbackUrl", "/api/github/connect");
    return NextResponse.redirect(signIn);
  }

  try {
    const url = getConnectGitHubUrl(session.user.id);
    return NextResponse.redirect(url);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "GitHub App is not configured";
    const repos = new URL("/repos", request.url);
    repos.searchParams.set("error", message);
    return NextResponse.redirect(repos);
  }
}
