import type {
  AnalyticsSummary,
  StoredFlowEvent,
  StoredFlowSession,
  TopPathStat,
  TopScreenStat,
} from "./types";

export type RouteLookup = Map<string, string>;

/**
 * Collapse consecutive duplicate screen ids (repeated focus on same frame).
 */
export function collapsePath(screenIds: string[]): string[] {
  const out: string[] = [];
  for (const id of screenIds) {
    if (out[out.length - 1] !== id) out.push(id);
  }
  return out;
}

/**
 * Build an ordered screen path from a session's focus / traverse events.
 */
export function pathFromEvents(events: StoredFlowEvent[]): string[] {
  const ordered = [...events].sort(
    (a, b) =>
      (a.pathIndex ?? Number.MAX_SAFE_INTEGER) -
        (b.pathIndex ?? Number.MAX_SAFE_INTEGER) ||
      a.createdAt.getTime() - b.createdAt.getTime(),
  );

  const ids: string[] = [];
  for (const event of ordered) {
    if (event.type === "screen_focus" && event.screenId) {
      ids.push(event.screenId);
      continue;
    }
    if (event.type === "edge_traverse") {
      if (event.fromScreenId && ids[ids.length - 1] !== event.fromScreenId) {
        ids.push(event.fromScreenId);
      }
      if (event.toScreenId) {
        ids.push(event.toScreenId);
      }
    }
  }
  return collapsePath(ids);
}

export function summarizeSessions(
  projectId: string,
  sessions: StoredFlowSession[],
  routes: RouteLookup,
  source: AnalyticsSummary["source"],
  limits: { screens?: number; paths?: number } = {},
): AnalyticsSummary {
  const screenLimit = limits.screens ?? 8;
  const pathLimit = limits.paths ?? 8;

  let views = 0;
  const visitors = new Set<string>();
  const screenCounts = new Map<string, number>();
  const pathCounts = new Map<string, { screenIds: string[]; count: number }>();

  for (const session of sessions) {
    const opened = session.events.some((e) => e.type === "view_open");
    if (opened) {
      views += 1;
      visitors.add(session.visitorKey);
    }

    for (const event of session.events) {
      if (event.type === "screen_focus" && event.screenId) {
        screenCounts.set(
          event.screenId,
          (screenCounts.get(event.screenId) ?? 0) + 1,
        );
      }
    }

    const path = pathFromEvents(session.events);
    if (path.length >= 2) {
      const key = path.join(">");
      const existing = pathCounts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        pathCounts.set(key, { screenIds: path, count: 1 });
      }
    }
  }

  const topScreens: TopScreenStat[] = [...screenCounts.entries()]
    .map(([screenId, count]) => ({
      screenId,
      routePath: routes.get(screenId) ?? null,
      count,
    }))
    .sort((a, b) => b.count - a.count || a.screenId.localeCompare(b.screenId))
    .slice(0, screenLimit);

  const topPaths: TopPathStat[] = [...pathCounts.values()]
    .map(({ screenIds, count }) => {
      const routeList = screenIds.map(
        (id) => routes.get(id) ?? id.slice(0, 8),
      );
      return {
        screenIds,
        routes: routeList,
        label: routeList.join(" → "),
        count,
      };
    })
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, pathLimit);

  return {
    projectId,
    views,
    uniqueViewers: visitors.size,
    topScreens,
    topPaths,
    source,
  };
}

/** Seed a few plausible demo sessions for UI review without live traffic. */
export function buildDemoSeedSessions(
  projectId: string,
  screenIds: string[],
): StoredFlowSession[] {
  const now = Date.now();
  const [home, about, post, settings] = screenIds;
  const mk = (
    id: string,
    visitorKey: string,
    events: Array<Omit<StoredFlowEvent, "id" | "sessionId" | "projectId">>,
  ): StoredFlowSession => ({
    id,
    projectId,
    visitorKey,
    userId: null,
    userAgent: "demo",
    startedAt: new Date(now - 86_400_000),
    lastSeenAt: new Date(now),
    events: events.map((e, i) => ({
      id: `${id}-e${i}`,
      sessionId: id,
      projectId,
      ...e,
    })),
  });

  const focus = (
    screenId: string,
    pathIndex: number,
    offsetMs: number,
  ): Omit<StoredFlowEvent, "id" | "sessionId" | "projectId"> => ({
    type: "screen_focus",
    screenId,
    edgeId: null,
    fromScreenId: null,
    toScreenId: null,
    pathIndex,
    createdAt: new Date(now - offsetMs),
  });

  const open = (
    offsetMs: number,
  ): Omit<StoredFlowEvent, "id" | "sessionId" | "projectId"> => ({
    type: "view_open",
    screenId: null,
    edgeId: null,
    fromScreenId: null,
    toScreenId: null,
    pathIndex: null,
    createdAt: new Date(now - offsetMs),
  });

  const traverse = (
    fromScreenId: string,
    toScreenId: string,
    pathIndex: number,
    offsetMs: number,
  ): Omit<StoredFlowEvent, "id" | "sessionId" | "projectId"> => ({
    type: "edge_traverse",
    screenId: null,
    edgeId: null,
    fromScreenId,
    toScreenId,
    pathIndex,
    createdAt: new Date(now - offsetMs),
  });

  const sessions: StoredFlowSession[] = [];

  // Popular path: Home → About → Home
  for (let i = 0; i < 5; i++) {
    sessions.push(
      mk(`demo-sess-about-${i}`, `visitor-about-${i}`, [
        open(80_000 - i * 1000),
        focus(home, 0, 79_000 - i * 1000),
        traverse(home, about, 1, 78_000 - i * 1000),
        focus(about, 1, 77_500 - i * 1000),
        traverse(about, home, 2, 76_000 - i * 1000),
        focus(home, 2, 75_500 - i * 1000),
      ]),
    );
  }

  // Home → Post
  for (let i = 0; i < 3; i++) {
    sessions.push(
      mk(`demo-sess-post-${i}`, `visitor-post-${i}`, [
        open(70_000 - i * 1000),
        focus(home, 0, 69_000 - i * 1000),
        traverse(home, post, 1, 68_000 - i * 1000),
        focus(post, 1, 67_500 - i * 1000),
      ]),
    );
  }

  // Home → Settings (failed frame curiosity)
  for (let i = 0; i < 2; i++) {
    sessions.push(
      mk(`demo-sess-settings-${i}`, `visitor-settings-${i}`, [
        open(60_000 - i * 1000),
        focus(home, 0, 59_000 - i * 1000),
        traverse(home, settings, 1, 58_000 - i * 1000),
        focus(settings, 1, 57_500 - i * 1000),
      ]),
    );
  }

  // Bounce: open only
  sessions.push(
    mk("demo-sess-bounce", "visitor-bounce", [open(50_000)]),
  );

  return sessions;
}
