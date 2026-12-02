import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import {
  buildDemoSeedSessions,
  summarizeSessions,
  type RouteLookup,
} from "./aggregate";
import type {
  AnalyticsSummary,
  RecordEventsInput,
  StoredFlowEvent,
  StoredFlowSession,
} from "./types";

const DEMO_PROJECT_IDS = new Set([
  "demo-analytics",
  "demo-project-viewer",
]);

type MemoryBucket = {
  sessions: Map<string, StoredFlowSession>;
};

const globalForAnalytics = globalThis as unknown as {
  storyboardAnalyticsMemory?: Map<string, MemoryBucket>;
};

function memoryRoot(): Map<string, MemoryBucket> {
  if (!globalForAnalytics.storyboardAnalyticsMemory) {
    globalForAnalytics.storyboardAnalyticsMemory = new Map();
  }
  return globalForAnalytics.storyboardAnalyticsMemory;
}

function bucketFor(projectId: string): MemoryBucket {
  const root = memoryRoot();
  let bucket = root.get(projectId);
  if (!bucket) {
    bucket = { sessions: new Map() };
    root.set(projectId, bucket);
    if (DEMO_PROJECT_IDS.has(projectId)) {
      seedDemoMemory(projectId, bucket);
    }
  }
  return bucket;
}

function seedDemoMemory(projectId: string, bucket: MemoryBucket) {
  const screenIds =
    projectId === "demo-project-viewer"
      ? [
          "demo-screen-home",
          "demo-screen-about",
          "demo-screen-post",
          "demo-screen-failed",
        ]
      : [
          "demo-analytics-home",
          "demo-analytics-about",
          "demo-analytics-post",
          "demo-analytics-settings",
        ];
  for (const session of buildDemoSeedSessions(projectId, screenIds)) {
    bucket.sessions.set(session.id, session);
  }
}

export function isMemoryAnalyticsMode(): boolean {
  if (process.env.STORYBOARD_ANALYTICS_DEMO === "1") return true;
  if (!process.env.DATABASE_URL?.trim()) return true;
  return false;
}

export function isDemoAnalyticsProject(projectId: string): boolean {
  return DEMO_PROJECT_IDS.has(projectId);
}

async function recordEventsMemory(
  projectId: string,
  input: RecordEventsInput,
): Promise<{ sessionId: string; accepted: number }> {
  const bucket = bucketFor(projectId);
  let session = bucket.sessions.get(input.sessionId);
  const now = new Date();

  if (!session) {
    session = {
      id: input.sessionId,
      projectId,
      visitorKey: input.visitorKey,
      userId: input.userId ?? null,
      userAgent: input.userAgent ?? null,
      startedAt: now,
      lastSeenAt: now,
      events: [],
    };
    bucket.sessions.set(session.id, session);
  } else {
    session.visitorKey = input.visitorKey;
    if (input.userId) session.userId = input.userId;
    if (input.userAgent) session.userAgent = input.userAgent;
    session.lastSeenAt = now;
  }

  let accepted = 0;
  for (const event of input.events) {
    const stored: StoredFlowEvent = {
      id: randomUUID(),
      sessionId: session.id,
      projectId,
      type: event.type,
      screenId: event.screenId ?? null,
      edgeId: event.edgeId ?? null,
      fromScreenId: event.fromScreenId ?? null,
      toScreenId: event.toScreenId ?? null,
      pathIndex: event.pathIndex ?? null,
      createdAt: event.createdAt ? new Date(event.createdAt) : now,
    };
    session.events.push(stored);
    accepted += 1;
  }

  return { sessionId: session.id, accepted };
}

async function summarizeMemory(
  projectId: string,
  routes: RouteLookup,
): Promise<AnalyticsSummary> {
  const bucket = bucketFor(projectId);
  return summarizeSessions(
    projectId,
    [...bucket.sessions.values()],
    routes,
    "memory",
  );
}

async function recordEventsPrisma(
  projectId: string,
  input: RecordEventsInput,
): Promise<{ sessionId: string; accepted: number }> {
  const now = new Date();
  await prisma.flowViewSession.upsert({
    where: { id: input.sessionId },
    create: {
      id: input.sessionId,
      projectId,
      visitorKey: input.visitorKey,
      userId: input.userId ?? null,
      userAgent: input.userAgent ?? null,
      startedAt: now,
      lastSeenAt: now,
    },
    update: {
      visitorKey: input.visitorKey,
      userId: input.userId ?? undefined,
      userAgent: input.userAgent ?? undefined,
      lastSeenAt: now,
    },
  });

  if (input.events.length === 0) {
    return { sessionId: input.sessionId, accepted: 0 };
  }

  const data = input.events.map((event) => ({
    sessionId: input.sessionId,
    projectId,
    type: event.type,
    screenId: event.screenId ?? null,
    edgeId: event.edgeId ?? null,
    fromScreenId: event.fromScreenId ?? null,
    toScreenId: event.toScreenId ?? null,
    pathIndex: event.pathIndex ?? null,
    createdAt: event.createdAt ? new Date(event.createdAt) : now,
  }));

  const result = await prisma.flowViewEvent.createMany({ data });
  return { sessionId: input.sessionId, accepted: result.count };
}

async function summarizePrisma(
  projectId: string,
  routes: RouteLookup,
): Promise<AnalyticsSummary> {
  const sessions = await prisma.flowViewSession.findMany({
    where: { projectId },
    include: { events: { orderBy: { createdAt: "asc" } } },
  });

  const mapped: StoredFlowSession[] = sessions.map((session) => ({
    id: session.id,
    projectId: session.projectId,
    visitorKey: session.visitorKey,
    userId: session.userId,
    userAgent: session.userAgent,
    startedAt: session.startedAt,
    lastSeenAt: session.lastSeenAt,
    events: session.events.map((event) => ({
      id: event.id,
      sessionId: event.sessionId,
      projectId: event.projectId,
      type: event.type,
      screenId: event.screenId,
      edgeId: event.edgeId,
      fromScreenId: event.fromScreenId,
      toScreenId: event.toScreenId,
      pathIndex: event.pathIndex,
      createdAt: event.createdAt,
    })),
  }));

  return summarizeSessions(projectId, mapped, routes, "prisma");
}

function preferMemory(projectId: string): boolean {
  if (isMemoryAnalyticsMode()) return true;
  // Standalone canvas demo has no Project row — always memory-backed.
  if (projectId === "demo-analytics") return true;
  return false;
}

export async function recordAnalyticsEvents(
  projectId: string,
  input: RecordEventsInput,
): Promise<{ sessionId: string; accepted: number; source: "prisma" | "memory" }> {
  if (preferMemory(projectId)) {
    const result = await recordEventsMemory(projectId, input);
    return { ...result, source: "memory" };
  }
  try {
    const result = await recordEventsPrisma(projectId, input);
    return { ...result, source: "prisma" };
  } catch {
    const result = await recordEventsMemory(projectId, input);
    return { ...result, source: "memory" };
  }
}

export async function getAnalyticsSummary(
  projectId: string,
  routes: RouteLookup,
): Promise<AnalyticsSummary> {
  if (preferMemory(projectId)) {
    return summarizeMemory(projectId, routes);
  }
  try {
    return await summarizePrisma(projectId, routes);
  } catch {
    return summarizeMemory(projectId, routes);
  }
}

/** Test helper — clear in-memory buckets. */
export function resetMemoryAnalyticsStore() {
  memoryRoot().clear();
}
