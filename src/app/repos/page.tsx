import Link from "next/link";
import { requireUser } from "@/lib/session";
import { listInstallationRepos } from "@/lib/github-app";
import { RepoSearch } from "./repo-search";

type SearchParams = Promise<{ error?: string; setup?: string }>;

export default async function ReposPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { user } = await requireUser();
  const params = await searchParams;
  const installationId = user.githubInstallationId;

  let repos: Awaited<ReturnType<typeof listInstallationRepos>> = [];
  let listError: string | null = params.error ?? null;

  if (installationId) {
    try {
      repos = await listInstallationRepos(installationId);
    } catch (error) {
      listError =
        error instanceof Error
          ? error.message
          : "Failed to list installation repositories";
    }
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl px-6 py-12">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm tracking-[0.2em] text-muted uppercase">Repos</p>
        <Link href="/projects" className="text-sm text-muted underline">
          Your projects
        </Link>
      </div>

      <h1 className="mt-3 text-3xl font-semibold tracking-tight">
        Pick a repository
      </h1>
      <p className="mt-3 text-muted">
        Storyboard reads repos through a GitHub App with Contents (read) and
        Metadata (read) only.
      </p>

      {params.setup ? (
        <p className="mt-4 rounded-md border border-line bg-panel px-4 py-3 text-sm text-accent">
          GitHub App {params.setup === "update" ? "updated" : "connected"}.
          Installation id stored on your account.
        </p>
      ) : null}

      {listError ? (
        <p className="mt-4 rounded-md border border-line bg-panel px-4 py-3 text-sm text-muted">
          {listError}
        </p>
      ) : null}

      {!installationId ? (
        <div className="mt-10 border border-dashed border-line px-5 py-8">
          <h2 className="text-lg font-medium">Connect GitHub</h2>
          <p className="mt-2 text-sm text-muted">
            Install the Storyboard GitHub App on the account or org that owns
            the repo. You will return here with an{" "}
            <code className="font-mono text-accent">installation_id</code>.
          </p>
          <Link
            href="/api/github/connect"
            className="mt-6 inline-block rounded-md bg-accent px-5 py-3 text-sm font-medium text-background"
          >
            Connect GitHub
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-muted">
            <span>
              Installation{" "}
              <code className="font-mono text-accent">{installationId}</code>
            </span>
            <Link
              href="/api/github/connect"
              className="underline hover:text-foreground"
            >
              Manage / reinstall
            </Link>
          </div>

          {repos.length === 0 && !listError ? (
            <div className="mt-10 border border-dashed border-line px-5 py-8 text-sm text-muted">
              No repositories on this installation. Grant access to at least
              one repo in the GitHub App settings, then refresh.
            </div>
          ) : (
            <RepoSearch repos={repos} installationId={installationId} />
          )}
        </>
      )}

      <Link href="/" className="mt-10 inline-block text-sm text-muted underline">
        Home
      </Link>
    </main>
  );
}
