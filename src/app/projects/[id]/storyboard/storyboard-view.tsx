"use client";

import dynamic from "next/dynamic";
import type { StoryboardEdge, StoryboardProject, StoryboardScreen } from "./types";

const StoryboardCanvas = dynamic(
  () => import("./storyboard-canvas").then((m) => m.StoryboardCanvas),
  {
    ssr: false,
    loading: () => (
      <p className="text-sm text-muted">Loading storyboard…</p>
    ),
  },
);

export function StoryboardView({
  project,
  screens,
  edges,
  readOnly = false,
  showAnalytics = false,
}: {
  project: StoryboardProject;
  screens: StoryboardScreen[];
  edges: StoryboardEdge[];
  readOnly?: boolean;
  /** Owner (or demo) surface — show analytics chrome + summary panel. */
  showAnalytics?: boolean;
}) {
  return (
    <StoryboardCanvas
      project={project}
      screens={screens}
      edges={edges}
      readOnly={readOnly}
      showAnalytics={showAnalytics}
    />
  );
}
