"use client";

import { useTransition } from "react";
import { renderProject } from "@/app/actions/render-project";

export function RenderProjectButton({
  projectId,
  label = "Render screenshots",
}: {
  projectId: string;
  label?: string;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      className="border border-accent bg-accent px-4 py-2 text-sm font-medium text-background disabled:opacity-60"
      onClick={() => {
        startTransition(() => {
          void renderProject(projectId);
        });
      }}
    >
      {pending ? "Rendering…" : label}
    </button>
  );
}
