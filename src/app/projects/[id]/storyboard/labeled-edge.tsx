"use client";

import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type Edge,
  type EdgeProps,
} from "@xyflow/react";

export type LabeledEdgeData = {
  label?: string | null;
  sourceFile?: string | null;
  sourceLine?: number | null;
  kind?: string;
};

export type LabeledFlowEdge = Edge<LabeledEdgeData, "labeled">;

/**
 * Soft board connectors: quiet by default, label + source reveal on hover.
 */
export function LabeledEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style,
  markerEnd,
  data,
}: EdgeProps<LabeledFlowEdge>) {
  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 18,
  });

  const label = data?.label || data?.kind || "";
  const hover =
    data?.sourceFile != null
      ? `${data.sourceFile}${data.sourceLine != null ? `:${data.sourceLine}` : ""}`
      : null;

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          ...style,
          strokeLinecap: "round",
        }}
        interactionWidth={24}
      />
      {label || hover ? (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan group pointer-events-auto absolute origin-center"
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            }}
          >
            {/* Invisible hit target keeps the soft edge quiet until hover. */}
            <div className="relative flex min-h-6 min-w-10 items-center justify-center">
              <span className="rounded-md border border-[#2e3340]/80 bg-[#141820]/0 px-2 py-0.5 font-mono text-[10px] text-[#b8b3a6] opacity-0 shadow-sm transition-opacity duration-150 group-hover:bg-[#141820]/95 group-hover:opacity-100">
                {label}
              </span>
              {hover ? (
                <span className="pointer-events-none absolute top-full left-1/2 z-10 mt-1.5 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-[#2e3340] bg-[#0e1218] px-2 py-1 font-mono text-[10px] text-[#e8c26a] group-hover:block">
                  {hover}
                </span>
              ) : null}
            </div>
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
}
