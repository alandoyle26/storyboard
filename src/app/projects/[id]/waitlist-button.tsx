"use client";

import { useState, useTransition } from "react";
import { joinFrameworkWaitlist } from "@/app/actions/projects";

export function WaitlistButton({ projectId }: { projectId: string }) {
  const [done, setDone] = useState(false);
  const [isPending, startTransition] = useTransition();

  if (done) {
    return (
      <p className="mt-6 text-sm text-accent">
        You&apos;re on the waitlist. We&apos;ll expand beyond Next.js App Router
        later.
      </p>
    );
  }

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => {
        startTransition(async () => {
          await joinFrameworkWaitlist(projectId);
          setDone(true);
        });
      }}
      className="mt-6 rounded-md border border-line bg-panel px-5 py-3 text-sm text-foreground transition hover:border-accent disabled:opacity-60"
    >
      {isPending ? "Joining…" : "Join the waitlist"}
    </button>
  );
}
