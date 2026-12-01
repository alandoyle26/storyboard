import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { StoryboardView } from "@/app/projects/[id]/storyboard/storyboard-view";

type Params = Promise<{ id: string }>;

/**
 * Public read-only storyboard. Available when `Project.isPublic` is true.
 */
export default async function PublicStoryboardPage({
  params,
}: {
  params: Params;
}) {
  const { id } = await params;

  const project = await prisma.project.findFirst({
    where: { id, isPublic: true },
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
    <main className="mx-auto min-h-screen w-full max-w-[1400px] px-4 py-8 md:px-6 md:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] tracking-[0.28em] text-muted uppercase">
            Shared storyboard
          </p>
          <h1 className="mt-2 font-mono text-2xl font-semibold tracking-tight md:text-3xl">
            {project.repoFullName}
          </h1>
          <p className="mt-2 text-sm text-muted">
            {pageCount} frames · {project.edges.length} links · read-only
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
        <Link href="/" className="text-sm text-muted underline">
          Storyboard
        </Link>
      </div>

      <section className="mt-8">
        <StoryboardView
          readOnly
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
    </main>
  );
}
