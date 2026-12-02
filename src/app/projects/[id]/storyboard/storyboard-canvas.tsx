"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  type EdgeMouseHandler,
  type EdgeTypes,
  type NodeMouseHandler,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  FRAME_HEIGHT,
  FRAME_WIDTH,
  groupStateScreens,
  layoutStoryboard,
} from "@/lib/storyboard-layout";
import { browserScreenshotUrl } from "@/lib/screenshot-url";
import {
  fetchAnalyticsSummary,
  postAnalyticsEvents,
} from "@/lib/analytics/client";
import {
  edgeHeatLookup,
  heatStroke,
  heatStrokeWidth,
  maxEdgeShare,
  screenHeatLookup,
} from "@/lib/analytics/heat";
import type { AnalyticsSummary } from "@/lib/analytics/types";
import { AnalyticsPanel } from "./analytics-panel";
import { FilmFrameNodeView, type FilmFrameNode } from "./film-frame-node";
import { FramePanel } from "./frame-panel";
import { LabeledEdge, type LabeledFlowEdge } from "./labeled-edge";
import type { StoryboardEdge, StoryboardProject, StoryboardScreen } from "./types";

const nodeTypes = { filmFrame: FilmFrameNodeView } satisfies NodeTypes;
const edgeTypes = { labeled: LabeledEdge } satisfies EdgeTypes;

const BOARD_BG = "#12141a";
const EDGE_STROKE = "#6a7180";

function displayTitle(screen: StoryboardScreen): string {
  if (screen.title && screen.title !== screen.routePath) return screen.title;
  if (screen.routePath === "/") return "Home";
  const trimmed = screen.routePath.replace(/^\//, "");
  return trimmed || screen.routePath;
}

export function StoryboardCanvas({
  project,
  screens,
  edges,
  readOnly = false,
  showAnalytics = false,
}: {
  project: StoryboardProject;
  screens: StoryboardScreen[];
  edges: StoryboardEdge[];
  readOnly?: boolean;
  showAnalytics?: boolean;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeStateId, setActiveStateId] = useState<string | null>(null);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [analyticsSummary, setAnalyticsSummary] =
    useState<AnalyticsSummary | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  const pathIndexRef = useRef(0);
  const lastScreenIdRef = useRef<string | null>(null);
  const viewRecordedRef = useRef(false);

  const byId = useMemo(
    () => new Map(screens.map((s) => [s.id, s])),
    [screens],
  );
  const statesByParent = useMemo(() => groupStateScreens(screens), [screens]);

  const edgeByPair = useMemo(() => {
    const map = new Map<string, StoryboardEdge>();
    for (const edge of edges) {
      if (!edge.toScreenId) continue;
      map.set(`${edge.fromScreenId}>${edge.toScreenId}`, edge);
    }
    return map;
  }, [edges]);

  const positions = useMemo(
    () => layoutStoryboard(screens, edges),
    [screens, edges],
  );

  const heatByEdge = useMemo(
    () => edgeHeatLookup(analyticsSummary?.edgeHeat ?? []),
    [analyticsSummary],
  );
  const heatByScreen = useMemo(
    () => screenHeatLookup(analyticsSummary?.screenHeat ?? []),
    [analyticsSummary],
  );
  const hottestShare = useMemo(
    () => maxEdgeShare(analyticsSummary?.edgeHeat ?? []),
    [analyticsSummary],
  );
  const heatEnabled = showAnalytics && Boolean(analyticsSummary);

  const loadAnalytics = useCallback(async () => {
    if (!showAnalytics) return;
    setAnalyticsLoading(true);
    const summary = await fetchAnalyticsSummary(project.id);
    setAnalyticsSummary(summary);
    setAnalyticsLoading(false);
  }, [project.id, showAnalytics]);

  useEffect(() => {
    if (viewRecordedRef.current) return;
    viewRecordedRef.current = true;
    void postAnalyticsEvents(project.id, [{ type: "view_open" }]);
  }, [project.id]);

  useEffect(() => {
    if (showAnalytics) {
      void loadAnalytics();
    }
  }, [showAnalytics, loadAnalytics]);

  const nodes: FilmFrameNode[] = useMemo(
    () =>
      positions.map((pos) => {
        const screen = byId.get(pos.id)!;
        const heat = heatByScreen.get(screen.id);
        return {
          id: screen.id,
          type: "filmFrame",
          position: pos.position,
          width: FRAME_WIDTH,
          height: FRAME_HEIGHT,
          data: {
            routePath: screen.routePath,
            title: displayTitle(screen),
            screenshotSrc: browserScreenshotUrl({
              projectId: project.id,
              screenId: screen.id,
              screenshotUrl: screen.screenshotUrl,
            }),
            renderStatus: screen.renderStatus,
            renderError: screen.renderError,
            kind: screen.kind,
            heatEnabled,
            heatSelected: heatEnabled && selectedId === screen.id,
            inboundCount: heat?.inbound ?? 0,
            outboundCount: heat?.outbound ?? 0,
          },
          selected: selectedId === screen.id,
        };
      }),
    [positions, byId, project.id, selectedId, heatEnabled, heatByScreen],
  );

  const flowEdges: LabeledFlowEdge[] = useMemo(
    () =>
      edges
        .filter((e) => e.toScreenId && byId.has(e.fromScreenId) && byId.has(e.toScreenId))
        .filter((e) => {
          const from = byId.get(e.fromScreenId);
          const to = byId.get(e.toScreenId!);
          return (
            from &&
            to &&
            (from.kind === "page" || from.kind === "overlay") &&
            (to.kind === "page" || to.kind === "overlay")
          );
        })
        .map((e) => {
          const to = byId.get(e.toScreenId!)!;
          const heat =
            heatByEdge.get(e.id) ??
            heatByEdge.get(`${e.fromScreenId}>${e.toScreenId}`);
          const share = heat?.share ?? 0;
          const stroke = heatEnabled
            ? heatStroke(share, hottestShare)
            : EDGE_STROKE;
          const width = heatEnabled
            ? heatStrokeWidth(share, hottestShare)
            : hoveredEdgeId === e.id
              ? 2
              : 1.35;
          const isOutgoingFromSelected =
            Boolean(selectedId) && e.fromScreenId === selectedId;
          const dimmed =
            heatEnabled && Boolean(selectedId) && !isOutgoingFromSelected;

          return {
            id: e.id,
            type: "labeled" as const,
            source: e.fromScreenId,
            target: e.toScreenId!,
            markerEnd: {
              type: MarkerType.ArrowClosed,
              width: 10,
              height: 10,
              color: stroke,
            },
            style: {
              stroke,
              strokeWidth:
                hoveredEdgeId === e.id ? Math.max(width, 2.2) : width,
              opacity: hoveredEdgeId === e.id && !dimmed ? 0.98 : 0.82,
            },
            data: {
              label: e.label ?? e.kind,
              sourceFile: e.sourceFile,
              sourceLine: e.sourceLine,
              kind: e.kind,
              emphasized: hoveredEdgeId === e.id,
              heatEnabled,
              traverseCount: heat?.count ?? 0,
              heatShare: share,
              nextPercent:
                heatEnabled && isOutgoingFromSelected
                  ? (heat?.fromShare ?? 0)
                  : null,
              toTitle: displayTitle(to),
              dimmed,
            },
          };
        }),
    [
      edges,
      byId,
      hoveredEdgeId,
      heatEnabled,
      heatByEdge,
      hottestShare,
      selectedId,
    ],
  );

  const selectedScreen = selectedId ? byId.get(selectedId) ?? null : null;
  const stateVariants = selectedScreen
    ? statesByParent.get(selectedScreen.routePath) ?? []
    : [];

  const panelScreen = useMemo(() => {
    if (!selectedScreen) return null;
    if (activeStateId) {
      return byId.get(activeStateId) ?? selectedScreen;
    }
    return selectedScreen;
  }, [selectedScreen, activeStateId, byId]);

  const panelScreenshot = panelScreen
    ? browserScreenshotUrl({
        projectId: project.id,
        screenId: panelScreen.id,
        screenshotUrl: panelScreen.screenshotUrl,
      })
    : null;

  const outgoing = useMemo(() => {
    if (!selectedScreen) return [];
    return edges
      .filter((e) => e.fromScreenId === selectedScreen.id)
      .map((e) => {
        const to = e.toScreenId ? byId.get(e.toScreenId) : null;
        return {
          ...e,
          toRoute: to?.routePath ?? null,
          toTitle: to ? displayTitle(to) : null,
        };
      });
  }, [edges, selectedScreen, byId]);

  const outgoingHeat = useMemo(() => {
    if (!heatEnabled || !selectedScreen) return undefined;
    return outgoing.map((edge) => ({
      ...edge,
      heat:
        heatByEdge.get(edge.id) ??
        (edge.toScreenId
          ? heatByEdge.get(`${edge.fromScreenId}>${edge.toScreenId}`) ?? null
          : null),
    }));
  }, [heatEnabled, selectedScreen, outgoing, heatByEdge]);

  const selectedScreenHeat = selectedScreen
    ? heatByScreen.get(selectedScreen.id) ?? null
    : null;

  const onNodeClick = useCallback<NodeMouseHandler<FilmFrameNode>>(
    (_event, node) => {
      const previousId = lastScreenIdRef.current;
      const nextId = node.id;
      const batch: Parameters<typeof postAnalyticsEvents>[1] = [];

      if (previousId && previousId !== nextId) {
        const edge = edgeByPair.get(`${previousId}>${nextId}`);
        batch.push({
          type: "edge_traverse",
          edgeId: edge?.id ?? null,
          fromScreenId: previousId,
          toScreenId: nextId,
          pathIndex: pathIndexRef.current,
        });
        pathIndexRef.current += 1;
      }

      batch.push({
        type: "screen_focus",
        screenId: nextId,
        pathIndex: pathIndexRef.current,
      });
      pathIndexRef.current += 1;
      lastScreenIdRef.current = nextId;

      void postAnalyticsEvents(project.id, batch);

      setSelectedId(nextId);
      setActiveStateId(null);
      setAnalyticsOpen(false);
    },
    [edgeByPair, project.id],
  );

  const onPaneClick = useCallback(() => {
    setSelectedId(null);
    setActiveStateId(null);
  }, []);

  const onEdgeMouseEnter = useCallback<EdgeMouseHandler<LabeledFlowEdge>>(
    (_event, edge) => {
      setHoveredEdgeId(edge.id);
    },
    [],
  );

  const onEdgeMouseLeave = useCallback<EdgeMouseHandler<LabeledFlowEdge>>(() => {
    setHoveredEdgeId(null);
  }, []);

  if (positions.length === 0) {
    return (
      <p className="text-sm text-muted">
        No page frames yet. Run the analyzer from the project page.
      </p>
    );
  }

  const showSide =
    analyticsOpen && showAnalytics
      ? "analytics"
      : panelScreen
        ? "frame"
        : null;

  const framePanel = panelScreen ? (
    <FramePanel
      projectId={project.id}
      repoFullName={project.repoFullName}
      commitSha={project.commitSha}
      screen={panelScreen}
      screenshotSrc={panelScreenshot}
      stateVariants={stateVariants}
      activeStateId={activeStateId}
      onSelectState={setActiveStateId}
      outgoing={outgoing}
      outgoingHeat={outgoingHeat}
      screenHeat={selectedScreenHeat}
      maxHeatShare={hottestShare}
      onClose={onPaneClick}
      readOnly={readOnly}
    />
  ) : null;

  const analyticsPanel = (
    <AnalyticsPanel
      summary={analyticsSummary}
      loading={analyticsLoading}
      onClose={() => setAnalyticsOpen(false)}
      onRefresh={() => {
        void loadAnalytics();
      }}
    />
  );

  const sidePanel =
    showSide === "analytics"
      ? analyticsPanel
      : showSide === "frame"
        ? framePanel
        : null;

  return (
    <div className="storyboard-board flex h-[min(86vh,960px)] w-full flex-col overflow-hidden rounded-md border border-[#2a2e38]/80 bg-[#12141a] shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] md:flex-row">
      <div className="relative min-h-[56%] min-w-0 flex-1">
        {showAnalytics ? (
          <div className="pointer-events-none absolute top-3 left-14 z-10 flex gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                setActiveStateId(null);
                setAnalyticsOpen((open) => !open);
              }}
              className={[
                "pointer-events-auto rounded-xl border px-3 py-1.5 text-xs tracking-wide uppercase",
                analyticsOpen
                  ? "border-accent bg-[#161a22]/95 text-accent"
                  : "border-[#2a2e38] bg-[#161a22]/95 text-muted hover:border-accent hover:text-foreground",
              ].join(" ")}
            >
              Analytics
            </button>
            {heatEnabled ? (
              <span className="pointer-events-none rounded-xl border border-[#2a6b4a]/60 bg-[#0e1a14]/90 px-2.5 py-1.5 font-mono text-[10px] tracking-wide text-[#7ddea8] uppercase">
                Path heat
              </span>
            ) : null}
          </div>
        ) : null}
        <ReactFlow
          nodes={nodes}
          edges={flowEdges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodeClick={onNodeClick}
          onPaneClick={onPaneClick}
          onEdgeMouseEnter={onEdgeMouseEnter}
          onEdgeMouseLeave={onEdgeMouseLeave}
          fitView
          fitViewOptions={{ padding: 0.24 }}
          minZoom={0.15}
          maxZoom={1.75}
          panOnScroll
          zoomOnScroll
          zoomOnPinch
          panOnDrag
          selectionOnDrag={false}
          nodesDraggable={!readOnly}
          nodesConnectable={false}
          elementsSelectable
          proOptions={{ hideAttribution: true }}
          defaultEdgeOptions={{ type: "labeled" }}
          className="storyboard-flow"
          style={{ background: BOARD_BG }}
        >
          <Controls
            showInteractive={false}
            position="bottom-left"
            className="!m-3 !overflow-hidden !rounded-[4px] !border-[#2a2e38] !bg-[#161a22]/95 !shadow-none [&>button]:!border-[#2a2e38] [&>button]:!bg-transparent [&>button]:!fill-[#c9c4b8]"
          />
          {!sidePanel ? (
            <MiniMap
              pannable
              zoomable
              position="bottom-right"
              nodeColor="#3d6ea5"
              maskColor="rgba(10,12,16,0.72)"
              className="!m-3 !overflow-hidden !rounded-[4px] !border-[#2a2e38] !bg-[#141820]/90"
            />
          ) : null}
        </ReactFlow>
      </div>

      {sidePanel ? (
        <>
          <div className="hidden w-[380px] shrink-0 md:block">{sidePanel}</div>
          <div className="max-h-[48%] shrink-0 overflow-hidden border-t border-[#2a2e38] md:hidden">
            {sidePanel}
          </div>
        </>
      ) : null}
    </div>
  );
}
