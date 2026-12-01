"use client";

import { useState, useTransition } from "react";
import { setProjectPublic } from "@/app/actions/share-project";

export function ShareToggle({
  projectId,
  initialPublic,
}: {
  projectId: string;
  initialPublic: boolean;
}) {
  const [isPublic, setIsPublic] = useState(initialPublic);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const sharePath = `/s/${projectId}`;

  function toggle() {
    const next = !isPublic;
    setError(null);
    startTransition(async () => {
      const result = await setProjectPublic(projectId, next);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setIsPublic(result.isPublic);
    });
  }

  async function copyLink() {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}${sharePath}`
        : sharePath;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("Could not copy link");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        className={[
          "border px-3 py-1.5 text-xs tracking-wide uppercase",
          isPublic
            ? "border-accent text-accent"
            : "border-line text-muted hover:border-[#4a5060]",
          pending ? "opacity-60" : "",
        ].join(" ")}
      >
        {isPublic ? "Public link on" : "Public link off"}
      </button>
      {isPublic ? (
        <button
          type="button"
          onClick={copyLink}
          className="font-mono text-xs text-muted underline hover:text-foreground"
        >
          {copied ? "Copied" : sharePath}
        </button>
      ) : (
        <span className="text-xs text-muted">
          Toggle on for a read-only share URL
        </span>
      )}
      {error ? <span className="text-xs text-[#e8b4a8]">{error}</span> : null}
    </div>
  );
}
