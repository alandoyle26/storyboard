"use client";

import { memo } from "react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";

export type FilmFrameData = {
  routePath: string;
  title: string;
  screenshotSrc: string | null;
  renderStatus: string;
  renderError: string | null;
  kind: string;
  selected?: boolean;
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
 * FigJam-like frame card: screenshot is the surface; title/route sit below
 * as secondary board labels. Failed/pending frames keep a clear placeholder.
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

  return (
    <div
      className={[
        "w-[320px] select-none transition-[transform,box-shadow] duration-200",
        selected ? "scale-[1.01]" : "",
      ].join(" ")}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !border-[#3a3f4c] !bg-[#8a8680] !opacity-40"
      />

      <div
        className={[
          "overflow-hidden rounded-xl border bg-[#161820] shadow-[0_12px_40px_rgba(0,0,0,0.35)]",
          selected
            ? "border-[#e8c26a]/80 ring-1 ring-[#e8c26a]/35"
            : "border-[#2e3340]/90",
          data.kind === "overlay" ? "border-dashed" : "",
        ].join(" ")}
      >
        <div className="relative aspect-[16/10] w-full bg-[#0c0e13]">
          {showImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={data.screenshotSrc!}
              alt={data.routePath}
              className="h-full w-full object-cover object-top"
              draggable={false}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2.5 bg-[radial-gradient(ellipse_at_center,#1a1e28_0%,#0c0e13_70%)] px-5 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-dashed border-[#3a3f4c] bg-[#12151c]/80">
                <span className="font-mono text-[10px] tracking-[0.14em] text-[#9a968c] uppercase">
                  {failed ? "!" : "…"}
                </span>
              </div>
              <p className="font-mono text-[10px] tracking-[0.2em] text-[#9a968c] uppercase">
                {statusLabel(data.renderStatus)}
              </p>
              <p className="max-w-[220px] text-xs leading-snug text-[#c9c4b8]">
                {failed
                  ? data.renderError || "Could not capture this frame"
                  : pending
                    ? "Awaiting render"
                    : data.renderError || "No screenshot"}
              </p>
            </div>
          )}
          {failed && data.screenshotSrc ? (
            <div className="absolute inset-x-0 bottom-0 bg-[#1a1210]/92 px-3 py-1.5 text-[10px] text-[#e8b4a8]">
              {data.renderError || statusLabel(data.renderStatus)}
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-3 px-1">
        <p className="truncate text-[13px] font-medium tracking-tight text-[#ebe7dc]">
          {data.title}
        </p>
        <p className="mt-0.5 truncate font-mono text-[11px] text-[#8a8680]">
          {data.routePath}
        </p>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !border-[#3a3f4c] !bg-[#8a8680] !opacity-40"
      />
    </div>
  );
}

export const FilmFrameNodeView = memo(FilmFrameNodeComponent);
