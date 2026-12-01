import Link from "next/link";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export default async function ProjectsPage() {
  const { user } = await requireUser();
  const projects = await prisma.project.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl px-6 py-12">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm tracking-[0.2em] text-muted uppercase">
          Projects
        </p>
        <Link href="/repos" className="text-sm text-muted underline">
          Import repo
        </Link>
      </div>

      <h1 className="mt-3 text-3xl font-semibold tracking-tight">
        Your storyboards
      </h1>
      <p className="mt-3 text-muted">
        Imported repos with pinned commit SHA and detected framework.
      </p>

      {projects.length === 0 ? (
        <div className="mt-10 border border-dashed border-line px-5 py-8 text-sm text-muted">
          No projects yet. Connect a repo from{" "}
          <Link href="/repos" className="text-accent underline">
            /repos
          </Link>
          .
        </div>
      ) : (
        <ul className="mt-10 divide-y divide-line border border-line">
          {projects.map((project) => (
            <li key={project.id}>
              <Link
                href={
                  project.status === "mapped" ||
                  project.status === "rendered" ||
                  project.status === "partial"
                    ? `/projects/${project.id}/storyboard`
                    : `/projects/${project.id}`
                }
                className="flex flex-col gap-1 px-4 py-4 transition hover:bg-panel sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-mono text-sm">{project.repoFullName}</p>
                  <p className="mt-1 text-xs text-muted">
                    {project.framework ?? "detecting…"}
                    {project.commitSha
                      ? ` · ${project.commitSha.slice(0, 7)}`
                      : ""}
                  </p>
                </div>
                <span className="font-mono text-xs text-accent">
                  {project.status}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Link href="/" className="mt-10 inline-block text-sm text-muted underline">
        Home
      </Link>
    </main>
  );
}
