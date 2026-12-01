import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { MapProjectButton } from "../map-project-button";
import { RenderProjectButton } from "../render-project-button";
import { MapView } from "./map-view";

type Params = Promise<{ id: string }>;

export default async function ProjectMapPage({ params }: { params: Params }) {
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

  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl px-6 py-12">
      <p className="text-sm tracking-[0.2em] text-muted uppercase">Flow map</p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-mono text-2xl font-semibold tracking-tight md:text-3xl">
            {project.repoFullName}
          </h1>
          <p className="mt-2 text-sm text-muted">
            {project.screens.length} screens · {project.edges.length} edges ·{" "}
            status <code className="font-mono text-accent">{project.status}</code>
            {project.error ? (
              <>
                {" · "}
                <span className="text-red-300">error: {project.error}</span>
              </>
            ) : null}
          </p>
        </div>
        {project.framework === "next-app-router" ? (
          <div className="flex flex-wrap gap-3">
            <MapProjectButton projectId={project.id} label="Re-run map" />
            <RenderProjectButton
              projectId={project.id}
              label={
                project.status === "rendered" || project.status === "partial"
                  ? "Re-render screenshots"
                  : "Render screenshots"
              }
            />
          </div>
        ) : null}
      </div>

      <section className="mt-8">
        <MapView
          screens={project.screens.map((s) => ({
            id: s.id,
            routePath: s.routePath,
            kind: s.kind,
            filePath: s.filePath,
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

      <div className="mt-8 flex flex-wrap gap-4 text-sm">
        <Link
          href={`/projects/${project.id}/storyboard`}
          className="text-accent underline"
        >
          Storyboard viewer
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
