"use client";

import { useMemo } from "react";
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  MarkerType,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

export type MapScreen = {
  id: string;
  routePath: string;
  kind: string;
  filePath: string;
  renderStatus?: string | null;
  renderError?: string | null;
};

export type MapEdge = {
  id: string;
  fromScreenId: string;
  toScreenId: string | null;
  kind: string;
  label: string | null;
  sourceFile: string | null;
  sourceLine: number | null;
};

function layoutNodes(screens: MapScreen[]): Node[] {
  const pages = screens.filter((s) => s.kind === "page");
  const overlays = screens.filter((s) => s.kind === "overlay");
  const states = screens.filter((s) => s.kind === "state");
  const ordered = [...pages, ...overlays, ...states];

  const cols = Math.max(3, Math.ceil(Math.sqrt(ordered.length)));
  return ordered.map((screen, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const status = screen.renderStatus && screen.renderStatus !== "pending"
      ? ` [${screen.renderStatus}]`
      : "";
    const title = screen.renderError
      ? `${screen.routePath} — ${screen.renderError}`
      : screen.routePath;
    const failed =
      screen.renderStatus === "error" || screen.renderStatus === "blocked";
    return {
      id: screen.id,
      position: { x: col * 220, y: row * 120 },
      data: {
        label: `${screen.routePath}${status}`,
      },
      title,
      style: {
        border: failed
          ? "1px solid #c45c5c"
          : screen.kind === "overlay"
            ? "1px dashed #e8c26a"
            : screen.kind === "state"
              ? "1px solid #5a6170"
              : "1px solid #2a2e38",
        background: "#14161c",
        color: "#f2f0ea",
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        fontSize: 12,
        padding: 10,
        borderRadius: 2,
        minWidth: 140,
      },
    };
  });
}

export function MapCanvas({
  screens,
  edges,
}: {
  screens: MapScreen[];
  edges: MapEdge[];
}) {
  const nodes = useMemo(() => layoutNodes(screens), [screens]);
  const flowEdges: Edge[] = useMemo(
    () =>
      edges
        .filter((e) => e.toScreenId)
        .map((e) => ({
          id: e.id,
          source: e.fromScreenId,
          target: e.toScreenId!,
          label: e.label ?? e.kind,
          markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 },
          style: { stroke: "#9a968c" },
          labelStyle: { fill: "#9a968c", fontSize: 10 },
          data: {
            sourceFile: e.sourceFile,
            sourceLine: e.sourceLine,
          },
        })),
    [edges],
  );

  if (screens.length === 0) {
    return (
      <p className="text-sm text-muted">
        No screens mapped yet. Run the analyzer from the project page.
      </p>
    );
  }

  return (
    <div className="h-[70vh] w-full border border-line bg-panel">
      <ReactFlow
        nodes={nodes}
        edges={flowEdges}
        fitView
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={20} color="#2a2e38" />
        <Controls />
        <MiniMap
          nodeColor="#1c2230"
          maskColor="rgba(11,12,15,0.7)"
          style={{ background: "#14161c" }}
        />
      </ReactFlow>
    </div>
  );
}
