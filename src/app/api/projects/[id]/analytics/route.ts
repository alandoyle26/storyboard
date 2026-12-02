import { NextResponse } from "next/server";
import {
  canReadAnalytics,
  resolveAnalyticsProject,
} from "@/lib/analytics/access";
import {
  getAnalyticsSummary,
  isMemoryAnalyticsMode,
} from "@/lib/analytics/store";
import { prisma } from "@/lib/prisma";

type Params = Promise<{ id: string }>;

const DEMO_ROUTES: Record<string, Array<[string, string]>> = {
  "demo-analytics": [
    ["demo-analytics-home", "/"],
    ["demo-analytics-about", "/about"],
    ["demo-analytics-post", "/posts/[id]"],
    ["demo-analytics-settings", "/settings"],
  ],
  "demo-project-viewer": [
    ["demo-screen-home", "/"],
    ["demo-screen-about", "/about"],
    ["demo-screen-post", "/posts/[id]"],
    ["demo-screen-failed", "/settings"],
  ],
};

async function routeLookup(projectId: string): Promise<Map<string, string>> {
  const demo = DEMO_ROUTES[projectId];
  if (demo) return new Map(demo);

  if (isMemoryAnalyticsMode()) {
    return new Map();
  }

  try {
    const screens = await prisma.screen.findMany({
      where: { projectId },
      select: { id: true, routePath: true },
    });
    return new Map(screens.map((s) => [s.id, s.routePath]));
  } catch {
    return new Map(DEMO_ROUTES[projectId] ?? []);
  }
}

/**
 * Owner-facing analytics summary: views, unique viewers, top screens/paths.
 */
export async function GET(
  _request: Request,
  { params }: { params: Params },
) {
  const { id: projectId } = await params;
  const project = await resolveAnalyticsProject(projectId);
  if (!project) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!(await canReadAnalytics(project))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const routes = await routeLookup(projectId);
  const summary = await getAnalyticsSummary(projectId, routes);
  return NextResponse.json(summary);
}
