import Link from "next/link";

/**
 * Stub: Phase 1 will list installation repositories via
 * GET /installation/repositories after GitHub App install.
 */
export default function ReposPage() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl px-6 py-12">
      <p className="text-sm tracking-[0.2em] text-muted uppercase">Repos</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">
        Pick a repository
      </h1>
      <p className="mt-3 text-muted">
        Stub page. Once Auth.js + the GitHub App are configured, this will list
        repos from the installation and create a Project on select.
      </p>

      <ul className="mt-10 divide-y divide-line border border-line">
        {["alandoyle26/storyboard", "example/next-app", "example/shop"].map(
          (name) => (
            <li
              key={name}
              className="flex items-center justify-between px-4 py-4"
            >
              <span className="font-mono text-sm">{name}</span>
              <Link
                href="/projects"
                className="rounded-md border border-line px-3 py-1.5 text-xs text-muted hover:border-accent hover:text-foreground"
              >
                Select (stub)
              </Link>
            </li>
          ),
        )}
      </ul>

      <Link href="/" className="mt-10 inline-block text-sm text-muted underline">
        Home
      </Link>
    </main>
  );
}
