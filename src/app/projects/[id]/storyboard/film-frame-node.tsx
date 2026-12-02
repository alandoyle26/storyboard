"use client";

import { memo } from "react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { formatCount } from "@/lib/analytics/heat";

export type FilmFrameData = {
  routePath: string;
  title: string;
  screenshotSrc: string | null;
  renderStatus: string;
  renderError: string | null;
  kind: string;
  selected?: boolean;
  /** Analytics heat: inbound traverse count for target connector. */
  inboundCount?: number;
  /** Analytics heat: outbound traverse count for source connector. */
  outboundCount?: number;
  /** Stronger glow when selected while path heat is on. */
  heatSelected?: boolean;
  heatEnabled?: boolean;
};

export type FilmFrameNode = Node<FilmFrameData, "filmFrame">;

function statusLabel(status: string): string {
  switch (status) {
    case "ok":
      return "Shot";
    case "redirected":
      return "Redirected";
    case "blocked":
      return "Blocked";
    case "error":
      return "Failed";
    case "pending":
      return "Pending";
    default:
      return status;
  }
}

/**
 * Origami Studio–inspired patch: compact rectangle, saturated title bar,
 * dark body with layer-style screenshot, clear circular ports. Not a sticky note.
 */
function FilmFrameNodeComponent({ data, selected }: NodeProps<FilmFrameNode>) {
  const failed =
    data.renderStatus === "error" ||
    data.renderStatus === "blocked" ||
    (data.renderStatus !== "ok" &&
      data.renderStatus !== "redirected" &&
      data.renderStatus !== "pending" &&
      Boolean(data.renderError));
  const pending = data.renderStatus === "pending" && !data.screenshotSrc;
  const showImage = Boolean(data.screenshotSrc) && !failed;
  const overlay = data.kind === "overlay";
  const heatEnabled = Boolean(data.heatEnabled);
  const heatSelected = Boolean(data.heatSelected);
  const inbound = data.inboundCount ?? 0;
  const outbound = data.outboundCount ?? 0;

  // Header color = patch identity (Origami: color lives in the banner, body stays dark).
  const headerTone = failed
    ? "bg-[#8a3d3a]"
    : pending
      ? "bg-[#5a5f6c]"
      : overlay
        ? "bg-[#6b4f9a]"
        : "bg-[#3d6ea5]";

  return (
    <div className="relative w-[300px] select-none">
      <Handle
        type="target"
        position={Position.Left}
        className={[
          "origami-port !-left-[5px] !h-[10px] !w-[10px] !border-[1.5px] !border-[#1a1d24]",
          heatSelected ? "!bg-[#7ddea8]" : "!bg-[#c9c4b8]",
        ].join(" ")}
      />
      {heatEnabled && inbound > 0 ? (
        <div className="pointer-events-none absolute top-1/2 -left-1 z-10 -translate-x-full -translate-y-[220%]">
          <span className="rounded-[3px] border border-[#2a6b4a]/65 bg-[#0e1a14]/92 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#7ddea8]">
            {formatCount(inbound)}
          </span>
        </div>
      ) : null}

      <div
        className={[
          "overflow-hidden rounded-[4px] border bg-[#1a1d24]",
          "shadow-[0_1px_0_rgba(255,255,255,0.04)_inset,0_4px_14px_rgba(0,0,0,0.28)]",
          "transition-[box-shadow,border-color] duration-150",
          heatSelected
            ? "border-[#2ecc71] ring-2 ring-[#2ecc71]/45 shadow-[0_0_0_1px_rgba(46,204,113,0.35),0_0_28px_rgba(46,204,113,0.22)]"
            : selected
              ? "border-[#e8c26a] ring-1 ring-[#e8c26a]/40"
              : "border-[#2c313c]",
          overlay && !selected && !heatSelected
            ? "border-dashed border-[#5a4a72]"
            : "",
        ].join(" ")}
      >
        {/* Title bar */}
        <div
          className={["flex h-7 items-center gap-2 px-2.5", headerTone].join(
            " ",
          )}
        >
          <p className="min-w-0 flex-1 truncate text-[12px] font-semibold tracking-tight text-white/95">
            {data.title}
          </p>
          <p className="shrink-0 truncate font-mono text-[10px] text-white/70">
            {data.routePath}
          </p>
        </div>

        {/* Layer / content preview */}
        <div className="relative aspect-[16/10] w-full bg-[#0e1014]">
          {showImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={data.screenshotSrc!}
              alt={data.routePath}
              className="h-full w-full object-cover object-top"
              draggable={false}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
              <p className="font-mono text-[10px] tracking-[0.18em] text-[#8a8680] uppercase">
                {statusLabel(data.renderStatus)}
              </p>
              <p className="max-w-[220px] text-[11px] leading-snug text-[#b8b3a6]">
                {failed
                  ? data.renderError || "Could not capture this frame"
                  : pending
                    ? "Awaiting render"
                    : data.renderError || "No screenshot"}
              </p>
            </div>
          )}
          {failed && data.screenshotSrc ? (
            <div className="absolute inset-x-0 bottom-0 bg-[#1a1210]/92 px-2.5 py-1 text-[10px] text-[#e8b4a8]">
              {data.renderError || statusLabel(data.renderStatus)}
            </div>
          ) : null}
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className={[
          "origami-port !-right-[5px] !h-[10px] !w-[10px] !border-[1.5px] !border-[#1a1d24]",
          heatSelected ? "!bg-[#7ddea8]" : "!bg-[#c9c4b8]",
        ].join(" ")}
      />
      {heatEnabled && outbound > 0 ? (
        <div className="pointer-events-none absolute top-1/2 -right-1 z-10 translate-x-full -translate-y-[220%]">
          <span className="rounded-[3px] border border-[#2a6b4a]/65 bg-[#0e1a14]/92 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#7ddea8]">
            {formatCount(outbound)}
          </span>
        </div>
      ) : null}
    </div>
  );
}

export const FilmFrameNodeView = memo(FilmFrameNodeComponent);
