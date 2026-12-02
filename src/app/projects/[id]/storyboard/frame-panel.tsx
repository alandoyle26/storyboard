"use client";

import { stateTypeOfRoute } from "./storyboard-helpers";
import type { StoryboardEdge, StoryboardScreen } from "./types";

export type FramePanelProps = {
  projectId: string;
  repoFullName: string;
  commitSha: string | null;
  screen: StoryboardScreen | null;
  screenshotSrc: string | null;
  stateVariants: StoryboardScreen[];
  activeStateId: string | null;
  onSelectState: (screenId: string | null) => void;
  outgoing: Array<
    StoryboardEdge & { toRoute: string | null; toTitle: string | null }
  >;
  onClose: () => void;
  readOnly?: boolean;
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
          </div>
        </div>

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
