"use client";

import { useTransition } from "react";
import { mapProject } from "@/app/actions/map-project";

export function MapProjectButton({
  projectId,
  label = "Map routes",
}: {
  projectId: string;
  label?: string;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => mapProject(projectId))}
      className="border border-accent bg-transparent px-4 py-2 text-sm text-accent transition hover:bg-accent hover:text-background disabled:opacity-60"
    >
      {pending ? "Mapping…" : label}
    </button>
  );
}
