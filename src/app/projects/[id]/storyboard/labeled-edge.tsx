"use client";

import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type Edge,
  type EdgeProps,
} from "@xyflow/react";
import { formatCount, formatPercent } from "@/lib/analytics/heat";

export type LabeledEdgeData = {
  label?: string | null;
  sourceFile?: string | null;
  sourceLine?: number | null;
  kind?: string;
  /** When true (cable hovered), reveal the soft label + source tip. */
  emphasized?: boolean;
  /** Analytics heat overlay active. */
  heatEnabled?: boolean;
  /** Traverse count along this edge. */
  traverseCount?: number;
  /** 0–1 share of all traversals (for stroke already applied via style). */
  heatShare?: number;
  /** When source node is selected: share of that node's outbound traffic. */
  nextPercent?: number | null;
  /** Human target title for next-% copy. */
  toTitle?: string | null;
  /** Dim non-relevant edges while a node is focused for next-%. */
  dimmed?: boolean;
};

export type LabeledFlowEdge = Edge<LabeledEdgeData, "labeled">;

/**
 * Origami-like cables: bezier paths between ports; quiet by default,
 * label + source reveal on hover. With analytics, show heat counts /
 * next-% near connectors.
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
  const heatEnabled = Boolean(data?.heatEnabled);
  const traverseCount = data?.traverseCount ?? 0;
  const nextPercent = data?.nextPercent ?? null;
  const dimmed = Boolean(data?.dimmed);
  const toTitle = data?.toTitle;

  const showNext = nextPercent != null && nextPercent > 0;
  const showCount = heatEnabled && traverseCount > 0 && !showNext;

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          ...style,
          strokeLinecap: "round",
          opacity: dimmed
            ? 0.22
            : style && typeof style === "object" && "opacity" in style
              ? (style.opacity as number)
              : 0.85,
          transition: "stroke 160ms ease, stroke-width 160ms ease, opacity 160ms ease",
        }}
        interactionWidth={28}
      />
      <EdgeLabelRenderer>
        {showCount ? (
          <div
            className="nodrag nopan pointer-events-none absolute origin-center"
            style={{
              transform: `translate(-50%, -140%) translate(${sourceX}px,${sourceY}px)`,
            }}
          >
            <span className="rounded-[3px] border border-[#2a6b4a]/70 bg-[#0e1a14]/92 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-[#7ddea8]">
              {formatCount(traverseCount)}
            </span>
          </div>
        ) : null}

        {showNext ? (
          <div
            className="nodrag nopan pointer-events-none absolute origin-center"
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            }}
          >
            <span className="whitespace-nowrap rounded-[4px] border border-[#2ecc71]/55 bg-[#0c1610]/95 px-2 py-1 font-mono text-[11px] font-semibold text-[#9aefc0] shadow-[0_0_12px_rgba(46,204,113,0.18)]">
              {formatPercent(nextPercent!)}
              {toTitle ? ` → ${toTitle}` : ""}
            </span>
          </div>
        ) : null}

        {!heatEnabled && (label || hover) ? (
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
        ) : null}
      </EdgeLabelRenderer>
    </>
  );
}
