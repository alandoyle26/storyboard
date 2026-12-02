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
  /** When true (cable hovered), reveal the soft label + source tip. */
  emphasized?: boolean;
};

export type LabeledFlowEdge = Edge<LabeledEdgeData, "labeled">;

/**
 * Origami-like cables: bezier paths between ports; quiet by default,
 * label + source reveal on hover.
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
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    curvature: 0.28,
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
        interactionWidth={28}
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
                "relative flex items-center justify-center transition-opacity duration-150",
                emphasized ? "opacity-100" : "opacity-0",
              ].join(" ")}
            >
              <span className="rounded-[3px] border border-[#3a4050] bg-[#161920]/95 px-1.5 py-0.5 font-mono text-[10px] text-[#b8b3a6]">
                {label || "link"}
              </span>
              {emphasized && hover ? (
                <span className="pointer-events-none absolute top-full left-1/2 z-10 mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-[3px] border border-[#2e3340] bg-[#0e1218] px-2 py-1 font-mono text-[10px] text-[#e8c26a]">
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
