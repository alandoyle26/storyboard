export type FlowEventType = "view_open" | "screen_focus" | "edge_traverse";

export type AnalyticsEventInput = {
  type: FlowEventType;
  screenId?: string | null;
  edgeId?: string | null;
  fromScreenId?: string | null;
  toScreenId?: string | null;
  pathIndex?: number | null;
  /** Client clock; server may ignore and stamp its own. */
  createdAt?: string;
};

export type RecordEventsInput = {
  sessionId: string;
  visitorKey: string;
  userId?: string | null;
  userAgent?: string | null;
  events: AnalyticsEventInput[];
};

export type StoredFlowEvent = {
  id: string;
  sessionId: string;
  projectId: string;
  type: FlowEventType;
  screenId: string | null;
  edgeId: string | null;
  fromScreenId: string | null;
  toScreenId: string | null;
  pathIndex: number | null;
  createdAt: Date;
};

export type StoredFlowSession = {
  id: string;
  projectId: string;
  visitorKey: string;
  userId: string | null;
  userAgent: string | null;
  startedAt: Date;
  lastSeenAt: Date;
  events: StoredFlowEvent[];
};

export type TopScreenStat = {
  screenId: string;
  routePath: string | null;
  count: number;
};

export type TopPathStat = {
  /** Ordered screen ids in the path. */
  screenIds: string[];
  /** Human routes when known. */
  routes: string[];
  label: string;
  count: number;
};

/** Canvas heat: traversal volume for a directed edge. */
export type EdgeHeatStat = {
  fromScreenId: string;
  toScreenId: string;
  edgeId: string | null;
  count: number;
  /** Share of all edge traversals (0–1). */
  share: number;
  /** Share of outbound traffic from `fromScreenId` (0–1). */
  fromShare: number;
};

/** Canvas heat: focus + connector traffic for a screen. */
export type ScreenHeatStat = {
  screenId: string;
  routePath: string | null;
  focusCount: number;
  inbound: number;
  outbound: number;
};

export type AnalyticsSummary = {
  projectId: string;
  views: number;
  uniqueViewers: number;
  topScreens: TopScreenStat[];
  topPaths: TopPathStat[];
  /** Directed edge traverse counts for path heat on the canvas. */
  edgeHeat: EdgeHeatStat[];
  /** Per-screen focus + inbound/outbound traverse totals. */
  screenHeat: ScreenHeatStat[];
  source: "prisma" | "memory";
};
