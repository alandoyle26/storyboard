"use client";

import { useCallback, useMemo, useState } from "react";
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
}: {
  project: StoryboardProject;
  screens: StoryboardScreen[];
  edges: StoryboardEdge[];
  readOnly?: boolean;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeStateId, setActiveStateId] = useState<string | null>(null);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);

  const byId = useMemo(
    () => new Map(screens.map((s) => [s.id, s])),
    [screens],
  );
  const statesByParent = useMemo(() => groupStateScreens(screens), [screens]);

  const positions = useMemo(
    () => layoutStoryboard(screens, edges),
    [screens, edges],
  );

  const nodes: FilmFrameNode[] = useMemo(
    () =>
      positions.map((pos) => {
        const screen = byId.get(pos.id)!;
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
          },
          selected: selectedId === screen.id,
        };
      }),
    [positions, byId, project.id, selectedId],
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
        .map((e) => ({
          id: e.id,
          type: "labeled" as const,
          source: e.fromScreenId,
          target: e.toScreenId!,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 10,
            height: 10,
            color: EDGE_STROKE,
          },
          style: {
            stroke: EDGE_STROKE,
            strokeWidth: hoveredEdgeId === e.id ? 2 : 1.35,
            opacity: hoveredEdgeId === e.id ? 0.95 : 0.78,
          },
          data: {
            label: e.label ?? e.kind,
            sourceFile: e.sourceFile,
            sourceLine: e.sourceLine,
            kind: e.kind,
            emphasized: hoveredEdgeId === e.id,
          },
        })),
    [edges, byId, hoveredEdgeId],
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

  const onNodeClick = useCallback<NodeMouseHandler<FilmFrameNode>>(
    (_event, node) => {
      setSelectedId(node.id);
      setActiveStateId(null);
    },
    [],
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

  const panel = panelScreen ? (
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
      onClose={onPaneClick}
      readOnly={readOnly}
    />
  ) : null;

  return (
    <div className="storyboard-board flex h-[min(86vh,960px)] w-full flex-col overflow-hidden rounded-md border border-[#2a2e38]/80 bg-[#12141a] shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] md:flex-row">
      <div className="relative min-h-[56%] min-w-0 flex-1">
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
          {!panelScreen ? (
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

      {panel ? (
        <>
          <div className="hidden w-[380px] shrink-0 md:block">{panel}</div>
          <div className="max-h-[48%] shrink-0 overflow-hidden border-t border-[#2a2e38] md:hidden">
            {panel}
          </div>
        </>
      ) : null}
    </div>
  );
}
