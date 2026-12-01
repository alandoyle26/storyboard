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
}: {
  project: StoryboardProject;
  screens: StoryboardScreen[];
  edges: StoryboardEdge[];
  readOnly?: boolean;
}) {
  return (
    <StoryboardCanvas
      project={project}
      screens={screens}
      edges={edges}
      readOnly={readOnly}
    />
  );
}
