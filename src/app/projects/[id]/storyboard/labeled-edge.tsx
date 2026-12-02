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
  /** When true (path hovered), reveal the soft label + source tip. */
  emphasized?: boolean;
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
  const emphasized = Boolean(data?.emphasized);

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
        interactionWidth={36}
      />
      {label || hover ? (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan pointer-events-none absolute origin-center"
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            }}
          >
            <div
              className={[
                "relative flex items-center justify-center rounded-md transition-opacity duration-150",
                emphasized ? "opacity-100" : "opacity-0",
              ].join(" ")}
            >
              <span className="rounded-md border border-[#3a4050] bg-[#141820]/95 px-2 py-0.5 font-mono text-[10px] text-[#b8b3a6] shadow-sm">
                {label || "link"}
              </span>
              {emphasized && hover ? (
                <span className="pointer-events-none absolute top-full left-1/2 z-10 mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-md border border-[#2e3340] bg-[#0e1218] px-2 py-1 font-mono text-[10px] text-[#e8c26a]">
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
