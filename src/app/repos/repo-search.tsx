"use client";

import { useMemo, useState, useTransition } from "react";
import { importRepo } from "@/app/actions/projects";
import type { InstallationRepo } from "@/lib/github-app";

type Props = {
  repos: InstallationRepo[];
  installationId: string;
};

export function RepoSearch({ repos, installationId }: Props) {
  const [query, setQuery] = useState("");
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return repos;
    return repos.filter(
      (repo) =>
        repo.fullName.toLowerCase().includes(q) ||
        (repo.description?.toLowerCase().includes(q) ?? false),
    );
  }, [repos, query]);

  return (
    <div className="mt-8">
      <label className="block text-sm text-muted" htmlFor="repo-search">
        Search repositories
      </label>
      <input
        id="repo-search"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Filter by name…"
        className="mt-2 w-full rounded-md border border-line bg-panel px-4 py-2.5 text-sm text-foreground outline-none placeholder:text-muted focus:border-accent"
      />

      <p className="mt-3 text-xs text-muted">
        {filtered.length} of {repos.length} repos
      </p>

      <ul className="mt-4 divide-y divide-line border border-line">
        {filtered.length === 0 ? (
          <li className="px-4 py-8 text-sm text-muted">
            No repositories match “{query}”.
          </li>
        ) : (
          filtered.map((repo) => (
            <li
              key={repo.id}
              className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate font-mono text-sm">{repo.fullName}</p>
                <p className="mt-1 text-xs text-muted">
                  {repo.private ? "Private" : "Public"} · default branch{" "}
                  <span className="font-mono">{repo.defaultBranch}</span>
                  {repo.description ? ` · ${repo.description}` : null}
                </p>
              </div>
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  setPendingId(repo.id);
                  startTransition(async () => {
                    await importRepo({
                      repoFullName: repo.fullName,
                      defaultBranch: repo.defaultBranch,
                      installationId,
                    });
                  });
                }}
                className="shrink-0 rounded-md border border-line bg-panel px-3 py-1.5 text-xs text-foreground transition hover:border-accent disabled:cursor-wait disabled:opacity-60"
              >
                {isPending && pendingId === repo.id
                  ? "Importing…"
                  : "Select"}
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
