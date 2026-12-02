"use client";

import {
  formatCount,
  formatPercent,
  heatStroke,
} from "@/lib/analytics/heat";
import type { EdgeHeatStat, ScreenHeatStat } from "@/lib/analytics/types";
import { stateTypeOfRoute } from "./storyboard-helpers";
import type { StoryboardEdge, StoryboardScreen } from "./types";

export type FrameOutgoing = StoryboardEdge & {
  toRoute: string | null;
  toTitle: string | null;
};

export type FramePanelProps = {
  projectId: string;
  repoFullName: string;
  commitSha: string | null;
  screen: StoryboardScreen | null;
  screenshotSrc: string | null;
  stateVariants: StoryboardScreen[];
  activeStateId: string | null;
  onSelectState: (screenId: string | null) => void;
  outgoing: FrameOutgoing[];
  onClose: () => void;
  readOnly?: boolean;
  /** When present, show path heat on the drawer preview + next steps. */
  screenHeat?: ScreenHeatStat | null;
  outgoingHeat?: Array<
    FrameOutgoing & { heat: EdgeHeatStat | null }
  >;
  maxHeatShare?: number;
};

function githubBlobUrl(
  repoFullName: string,
  commitSha: string | null,
  filePath: string,
): string | null {
  if (!commitSha) return null;
  return `https://github.com/${repoFullName}/blob/${commitSha}/${filePath}`;
}

export function FramePanel({
  repoFullName,
  commitSha,
  screen,
  screenshotSrc,
  stateVariants,
  activeStateId,
  onSelectState,
  outgoing,
  onClose,
  screenHeat = null,
  outgoingHeat,
  maxHeatShare = 0,
}: FramePanelProps) {
  if (!screen) return null;

  const sourceUrl = githubBlobUrl(repoFullName, commitSha, screen.filePath);
  const failed =
    screen.renderStatus === "error" || screen.renderStatus === "blocked";
  const stateTabs = [
    { id: null as string | null, label: "Loaded" },
    ...stateVariants.map((s) => ({
      id: s.id,
      label: stateTypeOfRoute(s.routePath) ?? "State",
    })),
  ];

  const heatRows =
    outgoingHeat ??
    outgoing.map((edge) => ({ ...edge, heat: null as EdgeHeatStat | null }));
  const showHeat = Boolean(screenHeat) || heatRows.some((row) => row.heat);
  const inbound = screenHeat?.inbound ?? 0;
  const outbound = screenHeat?.outbound ?? 0;
  const hottest =
    heatRows.reduce(
      (max, row) => Math.max(max, row.heat?.fromShare ?? 0),
      0,
    ) || maxHeatShare;

  return (
    <aside className="flex h-full w-full max-w-md flex-col border-l border-[#2a2e38]/90 bg-[#14161c]/96 backdrop-blur-md">
      <div className="flex items-start justify-between gap-3 border-b border-[#2a2e38]/90 px-5 py-4">
        <div className="min-w-0">
          <p className="text-[11px] tracking-[0.22em] text-muted uppercase">
            Patch
          </p>
          <h2 className="mt-1 truncate text-lg font-medium tracking-tight">
            {screen.title || screen.routePath}
          </h2>
          <p className="mt-1 truncate font-mono text-xs text-muted">
            {screen.routePath}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 border border-line px-2 py-1 text-xs text-muted hover:border-accent hover:text-foreground"
          aria-label="Close panel"
        >
          Close
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
        {stateVariants.length > 0 ? (
          <div className="mb-4 flex flex-wrap gap-2">
            {stateTabs.map((tab) => {
              const active =
                (tab.id === null && !activeStateId) || tab.id === activeStateId;
              return (
                <button
                  key={tab.label}
                  type="button"
                  onClick={() => onSelectState(tab.id)}
                  className={[
                    "border px-2.5 py-1 font-mono text-[11px] tracking-wide uppercase",
                    active
                      ? "border-accent text-accent"
                      : "border-line text-muted hover:border-[#4a5060]",
                  ].join(" ")}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="overflow-hidden rounded-xl border border-[#2a2e38] bg-[#0a0b0e] shadow-[0_8px_24px_rgba(0,0,0,0.25)]">
          <div className="relative aspect-[16/10] w-full">
            {screenshotSrc && !failed ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={screenshotSrc}
                alt={screen.routePath}
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
                <p className="font-mono text-[10px] tracking-[0.2em] text-muted uppercase">
                  {screen.renderStatus}
                </p>
                <p className="text-sm text-[#c9c4b8]">
                  {screen.renderError || "No screenshot for this frame"}
                </p>
              </div>
            )}

            {showHeat ? (
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#06140c]/88 via-transparent to-[#06140c]/35">
                <div className="absolute top-2 left-2 flex gap-1.5">
                  <span className="rounded-[3px] border border-[#2a6b4a]/70 bg-[#0e1a14]/92 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#7ddea8]">
                    in {formatCount(inbound)}
                  </span>
                  <span className="rounded-[3px] border border-[#2a6b4a]/70 bg-[#0e1a14]/92 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#7ddea8]">
                    out {formatCount(outbound)}
                  </span>
                </div>

                {heatRows.some((row) => row.heat && row.heat.count > 0) ? (
                  <div className="absolute right-2 bottom-2 left-2 space-y-1.5">
                    {heatRows
                      .filter((row) => row.heat && row.heat.count > 0)
                      .sort(
                        (a, b) =>
                          (b.heat?.fromShare ?? 0) - (a.heat?.fromShare ?? 0),
                      )
                      .slice(0, 3)
                      .map((row) => {
                        const share = row.heat!.fromShare;
                        const color = heatStroke(share, hottest || share);
                        return (
                          <div
                            key={row.id}
                            className="flex items-center gap-2 rounded-[4px] border border-[#1e3a2a]/80 bg-[#0a140f]/88 px-2 py-1.5"
                          >
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full"
                              style={{ background: color }}
                            />
                            <span className="min-w-0 flex-1 truncate text-[11px] text-[#d8e8de]">
                              {formatPercent(share)} →{" "}
                              {row.toTitle || row.toRoute || "next"}
                            </span>
                            <span
                              className="h-1 w-12 shrink-0 overflow-hidden rounded-full bg-[#142018]"
                              aria-hidden
                            >
                              <span
                                className="block h-full rounded-full"
                                style={{
                                  width: `${Math.max(8, Math.round(share * 100))}%`,
                                  background: color,
                                }}
                              />
                            </span>
                          </div>
                        );
                      })}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {showHeat ? (
          <section className="mt-5">
            <h3 className="text-[11px] tracking-[0.18em] text-muted uppercase">
              Path heat · next steps
            </h3>
            {heatRows.every((row) => !row.heat || row.heat.count === 0) ? (
              <p className="mt-3 text-sm text-muted">
                No outbound traffic recorded for this frame yet.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {heatRows
                  .slice()
                  .sort(
                    (a, b) =>
                      (b.heat?.fromShare ?? 0) - (a.heat?.fromShare ?? 0),
                  )
                  .map((row) => {
                    const share = row.heat?.fromShare ?? 0;
                    const count = row.heat?.count ?? 0;
                    const color = heatStroke(share, hottest || 0.01);
                    return (
                      <li
                        key={row.id}
                        className="flex items-center gap-3 border-b border-[#1e3a2a]/50 pb-2 last:border-0"
                      >
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ background: color }}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm text-foreground">
                            {row.toTitle || row.toRoute || row.label || "next"}
                          </p>
                          <p className="mt-0.5 font-mono text-[10px] text-muted">
                            {row.label || row.kind}
                            {row.toRoute ? ` · ${row.toRoute}` : ""}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p
                            className="font-mono text-sm font-semibold"
                            style={{ color }}
                          >
                            {count > 0 ? formatPercent(share) : "—"}
                          </p>
                          <p className="font-mono text-[10px] text-muted">
                            {formatCount(count)}
                          </p>
                        </div>
                      </li>
                    );
                  })}
              </ul>
            )}
          </section>
        ) : null}

        {screen.caption ? (
          <p className="mt-4 text-sm leading-relaxed text-[#c9c4b8]">
            {screen.caption}
          </p>
        ) : (
          <p className="mt-4 text-sm text-muted">
            {/* Phase 4 captions deferred */}
            Caption pending — Phase 4.
          </p>
        )}

        <dl className="mt-6 space-y-4">
          <div>
            <dt className="text-[11px] tracking-[0.18em] text-muted uppercase">
              File
            </dt>
            <dd className="mt-1 break-all font-mono text-xs text-foreground">
              {screen.filePath}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] tracking-[0.18em] text-muted uppercase">
              Render
            </dt>
            <dd className="mt-1 font-mono text-xs">
              <span className="text-accent">{screen.renderStatus}</span>
              {screen.renderError ? (
                <span className="mt-1 block text-[#e8b4a8]">
                  {screen.renderError}
                </span>
              ) : null}
            </dd>
          </div>
        </dl>

        <section className="mt-8">
          <h3 className="text-[11px] tracking-[0.18em] text-muted uppercase">
            Outgoing links
          </h3>
          {outgoing.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No outgoing edges.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {outgoing.map((edge) => (
                <li
                  key={edge.id}
                  className="border-b border-line/70 pb-3 last:border-0"
                >
                  <p className="text-sm text-foreground">
                    {edge.label || edge.kind}
                    {edge.toRoute ? (
                      <span className="text-muted"> → {edge.toRoute}</span>
                    ) : null}
                  </p>
                  {edge.sourceFile ? (
                    <p className="mt-1 font-mono text-[11px] text-muted">
                      {edge.sourceFile}
                      {edge.sourceLine != null ? `:${edge.sourceLine}` : ""}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        {sourceUrl ? (
          <a
            href={sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-8 inline-flex border border-line px-3 py-2 text-sm text-accent hover:border-accent"
          >
            View source on GitHub
          </a>
        ) : (
          <p className="mt-8 text-sm text-muted">
            Pin a commit SHA to link source on GitHub.
          </p>
        )}
      </div>
    </aside>
  );
}
