import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { MapProjectButton } from "../map-project-button";
import { RenderProjectButton } from "../render-project-button";
import { ShareToggle } from "./share-toggle";
import { StoryboardView } from "./storyboard-view";

type Params = Promise<{ id: string }>;

export default async function ProjectStoryboardPage({
  params,
}: {
  params: Params;
}) {
  const { user } = await requireUser();
  const { id } = await params;

  const project = await prisma.project.findFirst({
    where: { id, userId: user.id },
    include: {
      screens: { orderBy: { routePath: "asc" } },
      edges: true,
    },
  });

  if (!project) {
    notFound();
  }

  const pageCount = project.screens.filter(
    (s) => s.kind === "page" || s.kind === "overlay",
  ).length;

  return (
    <main className="mx-auto min-h-screen w-full max-w-[1600px] px-3 py-6 md:px-5 md:py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] tracking-[0.28em] text-muted uppercase">
            Storyboard
          </p>
          <h1 className="mt-2 font-mono text-2xl font-semibold tracking-tight md:text-3xl">
            {project.repoFullName}
          </h1>
          <p className="mt-2 text-sm text-muted">
            {pageCount} frames · {project.edges.length} links · status{" "}
            <code className="font-mono text-accent">{project.status}</code>
            {project.commitSha ? (
              <>
                {" · "}
                <code className="font-mono text-[11px] text-muted">
                  {project.commitSha.slice(0, 7)}
                </code>
              </>
            ) : null}
          </p>
        </div>
        <div className="flex flex-col items-start gap-3 sm:items-end">
          {project.framework === "next-app-router" ? (
            <div className="flex flex-wrap gap-3">
              <MapProjectButton projectId={project.id} label="Re-run map" />
              <RenderProjectButton
                projectId={project.id}
                label={
                  project.status === "rendered" || project.status === "partial"
                    ? "Re-render"
                    : "Render screenshots"
                }
              />
            </div>
          ) : null}
          <ShareToggle
            projectId={project.id}
            initialPublic={project.isPublic}
          />
        </div>
      </div>

      <section className="mt-8">
        <StoryboardView
          showAnalytics
          project={{
            id: project.id,
            repoFullName: project.repoFullName,
            commitSha: project.commitSha,
            status: project.status,
            isPublic: project.isPublic,
          }}
          screens={project.screens.map((s) => ({
            id: s.id,
            routePath: s.routePath,
            filePath: s.filePath,
            kind: s.kind,
            title: s.title,
            caption: s.caption,
            screenshotUrl: s.screenshotUrl,
            renderStatus: s.renderStatus,
            renderError: s.renderError,
          }))}
          edges={project.edges.map((e) => ({
            id: e.id,
            fromScreenId: e.fromScreenId,
            toScreenId: e.toScreenId,
            kind: e.kind,
            label: e.label,
            sourceFile: e.sourceFile,
            sourceLine: e.sourceLine,
          }))}
        />
      </section>

      <div className="mt-6 flex flex-wrap gap-4 text-sm">
        <Link
          href={`/projects/${project.id}/map`}
          className="text-muted underline"
        >
          Analyzer map
        </Link>
        <Link href={`/projects/${project.id}`} className="text-muted underline">
          Project details
        </Link>
        <Link href="/projects" className="text-muted underline">
          All projects
        </Link>
      </div>
    </main>
  );
}
