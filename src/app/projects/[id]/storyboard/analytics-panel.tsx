"use client";

import type { AnalyticsSummary } from "@/lib/analytics/types";

export type AnalyticsPanelProps = {
  summary: AnalyticsSummary | null;
  loading: boolean;
  onClose: () => void;
  onRefresh: () => void;
};

export function AnalyticsPanel({
  summary,
  loading,
  onClose,
  onRefresh,
}: AnalyticsPanelProps) {
  return (
    <aside className="flex h-full w-full max-w-md flex-col border-l border-[#2a2e38] bg-[#101218]/95 backdrop-blur-sm">
      <div className="flex items-start justify-between gap-3 border-b border-[#2a2e38] px-5 py-4">
        <div className="min-w-0">
          <p className="text-[11px] tracking-[0.22em] text-muted uppercase">
            Analytics
          </p>
          <h2 className="mt-1 text-lg font-medium tracking-tight">
            Flow views &amp; paths
          </h2>
          <p className="mt-1 text-xs text-muted">
            How visitors open this board and move through frames.
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={onRefresh}
            className="border border-[#2a2e38] px-2 py-1 text-xs text-muted hover:border-accent hover:text-foreground"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={onClose}
            className="border border-[#2a2e38] px-2 py-1 text-xs text-muted hover:border-accent hover:text-foreground"
            aria-label="Close analytics"
          >
            Close
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
        {loading && !summary ? (
          <p className="text-sm text-muted">Loading analytics…</p>
        ) : null}

        {summary ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="border border-[#2a2e38] bg-[#0c0e14] px-4 py-3">
                <p className="text-[11px] tracking-[0.18em] text-muted uppercase">
                  Views
                </p>
                <p className="mt-2 font-mono text-2xl text-accent">
                  {summary.views}
                </p>
              </div>
              <div className="border border-[#2a2e38] bg-[#0c0e14] px-4 py-3">
                <p className="text-[11px] tracking-[0.18em] text-muted uppercase">
                  Unique
                </p>
                <p className="mt-2 font-mono text-2xl text-accent">
                  {summary.uniqueViewers}
                </p>
              </div>
            </div>

            <p className="mt-3 font-mono text-[10px] tracking-wide text-muted uppercase">
              Source · {summary.source}
              {loading ? " · refreshing" : ""}
            </p>

            <section className="mt-8">
              <h3 className="text-[11px] tracking-[0.18em] text-muted uppercase">
                Top screens
              </h3>
              {summary.topScreens.length === 0 ? (
                <p className="mt-3 text-sm text-muted">No screen focus yet.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {summary.topScreens.map((row) => (
                    <li
                      key={row.screenId}
                      className="flex items-baseline justify-between gap-3 border-b border-[#2a2e38]/70 pb-2 last:border-0"
                    >
                      <span className="truncate font-mono text-sm">
                        {row.routePath ?? row.screenId}
                      </span>
                      <span className="shrink-0 font-mono text-xs text-accent">
                        {row.count}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="mt-8">
              <h3 className="text-[11px] tracking-[0.18em] text-muted uppercase">
                Top paths
              </h3>
              {summary.topPaths.length === 0 ? (
                <p className="mt-3 text-sm text-muted">
                  Paths appear after visitors move between frames.
                </p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {summary.topPaths.map((row) => (
                    <li
                      key={row.label}
                      className="border-b border-[#2a2e38]/70 pb-3 last:border-0"
                    >
                      <p className="text-sm leading-relaxed text-foreground">
                        {row.label}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-accent">
                        {row.count}×
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        ) : !loading ? (
          <p className="text-sm text-muted">
            No analytics yet. Open the board and click frames to record a path.
          </p>
        ) : null}
      </div>
    </aside>
  );
}
