import Link from "next/link";

/**
 * Stub: Phase 1 will list Project rows for the signed-in user and show
 * detected framework + pinned commit SHA.
 */
export default function ProjectsPage() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl px-6 py-12">
      <p className="text-sm tracking-[0.2em] text-muted uppercase">Projects</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">
        Your storyboards
      </h1>
      <p className="mt-3 text-muted">
        Stub page. Imported repos will appear here with status (
        <code className="font-mono text-accent">imported</code> →{" "}
        <code className="font-mono text-accent">mapped</code> →{" "}
        <code className="font-mono text-accent">rendered</code>).
      </p>

      <div className="mt-10 border border-dashed border-line px-5 py-8 text-sm text-muted">
        No projects yet. Connect a repo from{" "}
        <Link href="/repos" className="text-accent underline">
          /repos
        </Link>
        .
      </div>

      <Link href="/" className="mt-10 inline-block text-sm text-muted underline">
        Home
      </Link>
    </main>
  );
}
