import type {
  AnalyticsSummary,
  EdgeHeatStat,
  ScreenHeatStat,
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

type EdgeAccum = {
  fromScreenId: string;
  toScreenId: string;
  edgeId: string | null;
  count: number;
};

function buildEdgeHeat(edgeCounts: Map<string, EdgeAccum>): EdgeHeatStat[] {
  let total = 0;
  const outbound = new Map<string, number>();
  for (const row of edgeCounts.values()) {
    total += row.count;
    outbound.set(
      row.fromScreenId,
      (outbound.get(row.fromScreenId) ?? 0) + row.count,
    );
  }

  return [...edgeCounts.values()]
    .map((row) => {
      const fromTotal = outbound.get(row.fromScreenId) ?? 0;
      return {
        fromScreenId: row.fromScreenId,
        toScreenId: row.toScreenId,
        edgeId: row.edgeId,
        count: row.count,
        share: total > 0 ? row.count / total : 0,
        fromShare: fromTotal > 0 ? row.count / fromTotal : 0,
      };
    })
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.fromScreenId.localeCompare(b.fromScreenId) ||
        a.toScreenId.localeCompare(b.toScreenId),
    );
}

function buildScreenHeat(
  screenCounts: Map<string, number>,
  edgeHeat: EdgeHeatStat[],
  routes: RouteLookup,
): ScreenHeatStat[] {
  const inbound = new Map<string, number>();
  const outbound = new Map<string, number>();
  for (const edge of edgeHeat) {
    inbound.set(
      edge.toScreenId,
      (inbound.get(edge.toScreenId) ?? 0) + edge.count,
    );
    outbound.set(
      edge.fromScreenId,
      (outbound.get(edge.fromScreenId) ?? 0) + edge.count,
    );
  }

  const ids = new Set<string>([
    ...screenCounts.keys(),
    ...inbound.keys(),
    ...outbound.keys(),
  ]);

  return [...ids]
    .map((screenId) => ({
      screenId,
      routePath: routes.get(screenId) ?? null,
      focusCount: screenCounts.get(screenId) ?? 0,
      inbound: inbound.get(screenId) ?? 0,
      outbound: outbound.get(screenId) ?? 0,
    }))
    .sort(
      (a, b) =>
        b.focusCount - a.focusCount ||
        b.outbound + b.inbound - (a.outbound + a.inbound) ||
        a.screenId.localeCompare(b.screenId),
    );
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
  const edgeCounts = new Map<string, EdgeAccum>();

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
      if (
        event.type === "edge_traverse" &&
        event.fromScreenId &&
        event.toScreenId
      ) {
        const key = `${event.fromScreenId}>${event.toScreenId}`;
        const existing = edgeCounts.get(key);
        if (existing) {
          existing.count += 1;
          if (!existing.edgeId && event.edgeId) existing.edgeId = event.edgeId;
        } else {
          edgeCounts.set(key, {
            fromScreenId: event.fromScreenId,
            toScreenId: event.toScreenId,
            edgeId: event.edgeId,
            count: 1,
          });
        }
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

  const edgeHeat = buildEdgeHeat(edgeCounts);
  const screenHeat = buildScreenHeat(screenCounts, edgeHeat, routes);

  return {
    projectId,
    views,
    uniqueViewers: visitors.size,
    topScreens,
    topPaths,
    edgeHeat,
    screenHeat,
    source,
  };
}

/** Seed plausible demo traffic so canvas heat reads clearly (~300 home exits). */
export function buildDemoSeedSessions(
  projectId: string,
  screenIds: string[],
): StoredFlowSession[] {
  const now = Date.now();
  const [home, about, post, post2] = screenIds;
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

  // Home → About (70% of home outbound) — many return Home
  for (let i = 0; i < 210; i++) {
    const base = 900_000 - i * 40;
    sessions.push(
      mk(`demo-sess-about-${i}`, `visitor-about-${i}`, [
        open(base),
        focus(home, 0, base - 500),
        traverse(home, about, 1, base - 1000),
        focus(about, 1, base - 1500),
        ...(i < 150
          ? [
              traverse(about, home, 2, base - 2000),
              focus(home, 2, base - 2500),
            ]
          : []),
      ]),
    );
  }

  // Home → Post (20%)
  for (let i = 0; i < 60; i++) {
    const base = 700_000 - i * 40;
    sessions.push(
      mk(`demo-sess-post-${i}`, `visitor-post-${i}`, [
        open(base),
        focus(home, 0, base - 500),
        traverse(home, post, 1, base - 1000),
        focus(post, 1, base - 1500),
        ...(i < 40
          ? [
              traverse(post, home, 2, base - 2000),
              focus(home, 2, base - 2500),
            ]
          : []),
      ]),
    );
  }

  // Home → /posts/2 (10%) — real next-app route (no /settings in that app)
  for (let i = 0; i < 30; i++) {
    const base = 500_000 - i * 40;
    sessions.push(
      mk(`demo-sess-post2-${i}`, `visitor-post2-${i}`, [
        open(base),
        focus(home, 0, base - 500),
        traverse(home, post2, 1, base - 1000),
        focus(post2, 1, base - 1500),
      ]),
    );
  }

  // Bounce: open only
  for (let i = 0; i < 20; i++) {
    sessions.push(
      mk(`demo-sess-bounce-${i}`, `visitor-bounce-${i}`, [
        open(400_000 - i * 40),
      ]),
    );
  }

  return sessions;
}
