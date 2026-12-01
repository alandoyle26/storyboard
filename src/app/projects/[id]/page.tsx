import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { MapProjectButton } from "./map-project-button";
import { RenderProjectButton } from "./render-project-button";
import { WaitlistButton } from "./waitlist-button";

type Params = Promise<{ id: string }>;

export default async function ProjectDetailPage({
  params,
}: {
  params: Params;
}) {
  const { user } = await requireUser();
  const { id } = await params;

  const project = await prisma.project.findFirst({
    where: { id, userId: user.id },
  });

  if (!project) {
    notFound();
  }

  const supported = project.framework === "next-app-router";
  const unsupported = project.framework === "unsupported";

  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl px-6 py-12">
      <p className="text-sm tracking-[0.2em] text-muted uppercase">Project</p>
      <h1 className="mt-3 font-mono text-2xl font-semibold tracking-tight md:text-3xl">
        {project.repoFullName}
      </h1>
      <p className="mt-2 text-sm text-muted">
        Branch{" "}
        <code className="font-mono text-accent">{project.defaultBranch}</code>
        {" · "}
        status{" "}
        <code className="font-mono text-accent">{project.status}</code>
      </p>

      <section className="mt-10 border border-line bg-panel px-5 py-6">
        <h2 className="text-sm tracking-[0.15em] text-muted uppercase">
          Import result
        </h2>

        <dl className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted">Framework</dt>
            <dd className="mt-1 font-mono text-sm">
              {project.framework ?? "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Pinned commit SHA</dt>
            <dd className="mt-1 break-all font-mono text-sm">
              {project.commitSha ?? "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Installation id</dt>
            <dd className="mt-1 font-mono text-sm">{project.installationId}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">GitHub</dt>
            <dd className="mt-1 text-sm">
              {project.commitSha ? (
                <a
                  href={`https://github.com/${project.repoFullName}/tree/${project.commitSha}`}
                  className="text-accent underline"
                  target="_blank"
                  rel="noreferrer"
                >
                  View at SHA
                </a>
              ) : (
                "—"
              )}
            </dd>
          </div>
        </dl>

        {supported ? (
          <div className="mt-6 flex flex-col gap-4">
            <p className="text-sm text-foreground">
              Next.js App Router detected. Map routes from this commit, then
              render real screenshots in the locked-down sandbox.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <MapProjectButton
                projectId={project.id}
                label={
                  project.status === "mapped" ||
                  project.status === "rendered" ||
                  project.status === "partial"
                    ? "Re-run map"
                    : "Map routes"
                }
              />
              {project.status === "mapped" ||
              project.status === "rendered" ||
              project.status === "partial" ||
              project.status === "error" ? (
                <RenderProjectButton
                  projectId={project.id}
                  label={
                    project.status === "rendered" || project.status === "partial"
                      ? "Re-render screenshots"
                      : "Render screenshots"
                  }
                />
              ) : null}
              {project.status === "mapped" ||
              project.status === "rendered" ||
              project.status === "partial" ? (
                <>
                  <Link
                    href={`/projects/${project.id}/storyboard`}
                    className="border border-accent px-3 py-2 text-sm text-accent"
                  >
                    Open storyboard
                  </Link>
                  <Link
                    href={`/projects/${project.id}/map`}
                    className="text-sm text-muted underline"
                  >
                    Analyzer map
                  </Link>
                </>
              ) : null}
            </div>
          </div>
        ) : null}

        {unsupported ? (
          <div className="mt-6">
            <p className="text-lg font-medium">Not supported yet</p>
            <p className="mt-2 text-sm text-muted">
              {project.error ??
                "Storyboard v1 only supports Next.js App Router repositories."}
            </p>
            <WaitlistButton projectId={project.id} />
          </div>
        ) : null}

        {project.status === "error" && !unsupported ? (
          <p className="mt-6 text-sm text-muted">
            Import failed: {project.error ?? "Unknown error"}
          </p>
        ) : null}
      </section>

      <div className="mt-10 flex flex-wrap gap-4 text-sm">
        <Link href="/repos" className="text-muted underline">
          Pick another repo
        </Link>
        <Link href="/projects" className="text-muted underline">
          All projects
        </Link>
      </div>
    </main>
  );
}
