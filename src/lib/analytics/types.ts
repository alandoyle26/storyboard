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

export type AnalyticsSummary = {
  projectId: string;
  views: number;
  uniqueViewers: number;
  topScreens: TopScreenStat[];
  topPaths: TopPathStat[];
  source: "prisma" | "memory";
};
