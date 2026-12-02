import Link from "next/link";
import { StoryboardView } from "@/app/projects/[id]/storyboard/storyboard-view";
import type {
  StoryboardEdge,
  StoryboardProject,
  StoryboardScreen,
} from "@/app/projects/[id]/storyboard/types";

/**
 * DB-free analytics demo. Uses the memory analytics store + public PNGs so
 * cloud agents without Auth/Postgres can still review the MVP UI.
 */
const project: StoryboardProject = {
  id: "demo-analytics",
  repoFullName: "alandoyle26/next-app",
  commitSha: "abcdef0123456789abcdef0123456789abcdef01",
  status: "rendered",
  isPublic: true,
};

const screens: StoryboardScreen[] = [
  {
    id: "demo-analytics-home",
    routePath: "/",
    filePath: "src/app/page.tsx",
    kind: "page",
    title: "Home",
    caption: "Entry frame for the demo flow.",
    screenshotUrl: "/demo-analytics/home.png",
    renderStatus: "ok",
    renderError: null,
  },
  {
    id: "demo-analytics-about",
    routePath: "/about",
    filePath: "src/app/about/page.tsx",
    kind: "page",
    title: "About",
    caption: null,
    screenshotUrl: "/demo-analytics/about.png",
    renderStatus: "ok",
    renderError: null,
  },
  {
    id: "demo-analytics-post",
    routePath: "/posts/[id]",
    filePath: "src/app/posts/[id]/page.tsx",
    kind: "page",
    title: "Post",
    caption: null,
    screenshotUrl: "/demo-analytics/post.png",
    renderStatus: "ok",
    renderError: null,
  },
  {
    id: "demo-analytics-post-2",
    routePath: "/posts/2",
    filePath: "app/posts/[id]/page.tsx",
    kind: "page",
    title: "App Router basics",
    caption: null,
    screenshotUrl: "/demo-analytics/post-2.png",
    renderStatus: "ok",
    renderError: null,
  },
];

const edges: StoryboardEdge[] = [
  {
    id: "demo-analytics-edge-home-about",
    fromScreenId: "demo-analytics-home",
    toScreenId: "demo-analytics-about",
    kind: "link",
    label: "About",
    sourceFile: "src/components/Nav.tsx",
    sourceLine: 18,
  },
  {
    id: "demo-analytics-edge-home-post",
    fromScreenId: "demo-analytics-home",
    toScreenId: "demo-analytics-post",
    kind: "link",
    label: "Read post",
    sourceFile: "src/app/page.tsx",
    sourceLine: 42,
  },
  {
    id: "demo-analytics-edge-about-home",
    fromScreenId: "demo-analytics-about",
    toScreenId: "demo-analytics-home",
    kind: "link",
    label: "Home",
    sourceFile: "src/components/Nav.tsx",
    sourceLine: 12,
  },
  {
    id: "demo-analytics-edge-post-home",
    fromScreenId: "demo-analytics-post",
    toScreenId: "demo-analytics-home",
    kind: "link",
    label: "Back",
    sourceFile: "src/app/posts/[id]/page.tsx",
    sourceLine: 28,
  },
  {
    id: "demo-analytics-edge-home-post-2",
    fromScreenId: "demo-analytics-home",
    toScreenId: "demo-analytics-post-2",
    kind: "link",
    label: "App Router basics",
    sourceFile: "app/page.tsx",
    sourceLine: 14,
  },
  {
    id: "demo-analytics-edge-about-post-2",
    fromScreenId: "demo-analytics-about",
    toScreenId: "demo-analytics-post-2",
    kind: "link",
    label: "App Router basics",
    sourceFile: "app/about/page.tsx",
    sourceLine: 13,
  },
];

export default function DemoAnalyticsPage() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-[1400px] px-4 py-8 md:px-6 md:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] tracking-[0.28em] text-muted uppercase">
            Analytics demo
          </p>
          <h1 className="mt-2 font-mono text-2xl font-semibold tracking-tight md:text-3xl">
            {project.repoFullName}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Seeded path heat on the canvas (~300 Home exits, 70% → About) — no
            Auth or Postgres required. Green cables scale by traffic; click a
            frame for next-% labels and drawer heat, or open{" "}
            <span className="text-accent">Analytics</span> for the summary panel.
          </p>
        </div>
        <Link href="/" className="text-sm text-muted underline">
          Storyboard
        </Link>
      </div>

      <section className="mt-8">
        <StoryboardView
          showAnalytics
          readOnly
          project={project}
          screens={screens}
          edges={edges}
        />
      </section>
    </main>
  );
}
