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
        "w-[280px] select-none",
        selected ? "opacity-100" : "opacity-95",
      ].join(" ")}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2 !w-2 !border-line !bg-muted"
      />
      <div
        className={[
          "overflow-hidden border bg-[#0e1014]",
          selected ? "border-accent" : "border-line",
          data.kind === "overlay" ? "border-dashed" : "",
        ].join(" ")}
      >
        {/* Film sprocket strip */}
        <div className="flex h-2.5 items-center justify-between gap-1 bg-[#161922] px-1.5">
          {Array.from({ length: 8 }).map((_, i) => (
            <span
              key={i}
              className="h-1.5 w-2.5 rounded-[1px] bg-[#0b0c0f] opacity-80"
            />
          ))}
        </div>

        <div className="relative aspect-[16/10] w-full bg-[#0a0b0e]">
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
              <p className="font-mono text-[10px] tracking-[0.2em] text-muted uppercase">
                {statusLabel(data.renderStatus)}
              </p>
              <p className="text-xs leading-snug text-[#c9c4b8]">
                {failed
                  ? data.renderError || "Could not capture this frame"
                  : pending
                    ? "Awaiting render"
                    : data.renderError || "No screenshot"}
              </p>
            </div>
          )}
          {failed && data.screenshotSrc ? (
            <div className="absolute inset-x-0 bottom-0 bg-[#1a1210]/90 px-2 py-1 text-[10px] text-[#e8b4a8]">
              {data.renderError || statusLabel(data.renderStatus)}
            </div>
          ) : null}
        </div>

        <div className="flex h-2.5 items-center justify-between gap-1 bg-[#161922] px-1.5">
          {Array.from({ length: 8 }).map((_, i) => (
            <span
              key={i}
              className="h-1.5 w-2.5 rounded-[1px] bg-[#0b0c0f] opacity-80"
            />
          ))}
        </div>
      </div>

      <div className="mt-2 px-0.5">
        <p className="truncate text-sm font-medium tracking-tight text-foreground">
          {data.title}
        </p>
        <p className="mt-0.5 truncate font-mono text-[11px] text-muted">
          {data.routePath}
        </p>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!h-2 !w-2 !border-line !bg-muted"
      />
    </div>
  );
}

export const FilmFrameNodeView = memo(FilmFrameNodeComponent);
