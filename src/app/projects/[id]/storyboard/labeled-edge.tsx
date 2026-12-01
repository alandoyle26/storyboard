"use client";

import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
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
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  });

  const label = data?.label || data?.kind || "";
  const hover =
    data?.sourceFile != null
      ? `${data.sourceFile}${data.sourceLine != null ? `:${data.sourceLine}` : ""}`
      : null;

  return (
    <>
      <BaseEdge id={id} path={edgePath} markerEnd={markerEnd} style={style} />
      {label || hover ? (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan group pointer-events-auto absolute origin-center"
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            }}
          >
            <div className="relative">
              <span className="border border-line bg-[#14161c]/95 px-1.5 py-0.5 font-mono text-[10px] text-[#b8b3a6]">
                {label}
              </span>
              {hover ? (
                <span className="pointer-events-none absolute top-full left-1/2 z-10 mt-1 hidden -translate-x-1/2 whitespace-nowrap border border-line bg-[#0e1014] px-2 py-1 font-mono text-[10px] text-accent group-hover:block">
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
