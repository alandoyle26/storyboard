import { NextResponse } from "next/server";
import {
  canIngestAnalytics,
  currentUserId,
  resolveAnalyticsProject,
} from "@/lib/analytics/access";
import { recordAnalyticsEvents } from "@/lib/analytics/store";
import type { AnalyticsEventInput, FlowEventType } from "@/lib/analytics/types";

type Params = Promise<{ id: string }>;

const ALLOWED_TYPES = new Set<FlowEventType>([
  "view_open",
  "screen_focus",
  "edge_traverse",
]);

function parseEvents(raw: unknown): AnalyticsEventInput[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 50) return null;
  const events: AnalyticsEventInput[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") return null;
    const row = item as Record<string, unknown>;
    const type = row.type;
    if (typeof type !== "string" || !ALLOWED_TYPES.has(type as FlowEventType)) {
      return null;
    }
    events.push({
      type: type as FlowEventType,
      screenId: typeof row.screenId === "string" ? row.screenId : null,
      edgeId: typeof row.edgeId === "string" ? row.edgeId : null,
      fromScreenId:
        typeof row.fromScreenId === "string" ? row.fromScreenId : null,
      toScreenId: typeof row.toScreenId === "string" ? row.toScreenId : null,
      pathIndex: typeof row.pathIndex === "number" ? row.pathIndex : null,
      createdAt: typeof row.createdAt === "string" ? row.createdAt : undefined,
    });
  }
  return events;
}

/**
 * Ingest flow analytics events for a project (owner or public share).
 */
export async function POST(
  request: Request,
  { params }: { params: Params },
) {
  const { id: projectId } = await params;
  const project = await resolveAnalyticsProject(projectId);
  if (!project) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!(await canIngestAnalytics(project))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const payload = body as Record<string, unknown>;
  const sessionId =
    typeof payload.sessionId === "string" ? payload.sessionId.trim() : "";
  const visitorKey =
    typeof payload.visitorKey === "string" ? payload.visitorKey.trim() : "";
  const events = parseEvents(payload.events);

  if (!sessionId || sessionId.length > 80 || !visitorKey || visitorKey.length > 80) {
    return NextResponse.json(
      { error: "sessionId and visitorKey are required" },
      { status: 400 },
    );
  }
  if (!events) {
    return NextResponse.json({ error: "Invalid events" }, { status: 400 });
  }

  const userId = await currentUserId();
  const userAgent = request.headers.get("user-agent")?.slice(0, 240) ?? null;

  const result = await recordAnalyticsEvents(projectId, {
    sessionId,
    visitorKey,
    userId,
    userAgent,
    events,
  });

  return NextResponse.json(result);
}
