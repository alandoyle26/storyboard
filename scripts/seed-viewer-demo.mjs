/**
 * Local-only seed for the storyboard viewer demo (Origami-style patches).
 * Creates a public project at /s/demo-project-viewer with next-app frames.
 *
 * Usage: node scripts/seed-viewer-demo.mjs
 */
import { copyFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const mediaCandidates = [
  process.env.STORYBOARD_DEMO_MEDIA,
  "/cursor/stores/bc-01a233aa-ee62-7417-83eb-cd6794e69487/media",
  join(root, "media"),
].filter(Boolean);

async function resolveMediaRoot() {
  const { access } = await import("node:fs/promises");
  for (const candidate of mediaCandidates) {
    try {
      await access(join(candidate, "next-app-v2-home.png"));
      return candidate;
    } catch {
      // try next
    }
  }
  throw new Error(
    "Demo screenshots not found. Set STORYBOARD_DEMO_MEDIA to a folder with next-app-v2-*.png",
  );
}

const PROJECT_ID = "demo-project-viewer";
const USER_ID = "demo-viewer-user";

const prisma = new PrismaClient();

const screens = [
  {
    id: "demo-screen-home",
    routePath: "/",
    filePath: "src/app/page.tsx",
    kind: "page",
    title: "Home",
    caption: null,
    media: "next-app-v2-home.png",
    renderStatus: "ok",
    renderError: null,
  },
  {
    id: "demo-screen-about",
    routePath: "/about",
    filePath: "src/app/about/page.tsx",
    kind: "page",
    title: "About",
    caption: null,
    media: "next-app-v2-about.png",
    renderStatus: "ok",
    renderError: null,
  },
  {
    id: "demo-screen-post",
    routePath: "/posts/[id]",
    filePath: "src/app/posts/[id]/page.tsx",
    kind: "page",
    title: "Post",
    caption: null,
    media: "next-app-v2-post.png",
    renderStatus: "ok",
    renderError: null,
  },
  {
    id: "demo-screen-home-loading",
    routePath: "/~loading",
    filePath: "src/app/loading.tsx",
    kind: "state",
    title: "Home loading",
    caption: null,
    media: null,
    renderStatus: "pending",
    renderError: null,
  },
  {
    id: "demo-screen-post-2",
    routePath: "/posts/2",
    filePath: "app/posts/[id]/page.tsx",
    kind: "page",
    title: "App Router basics",
    caption: null,
    media: "next-app-v2-post-2.png",
    renderStatus: "ok",
    renderError: null,
  },
];

const edges = [
  {
    id: "demo-edge-home-about",
    fromScreenId: "demo-screen-home",
    toScreenId: "demo-screen-about",
    kind: "link",
    label: "About",
    sourceFile: "src/components/Nav.tsx",
    sourceLine: 18,
  },
  {
    id: "demo-edge-home-post",
    fromScreenId: "demo-screen-home",
    toScreenId: "demo-screen-post",
    kind: "link",
    label: "Read post",
    sourceFile: "src/app/page.tsx",
    sourceLine: 42,
  },
  {
    id: "demo-edge-about-home",
    fromScreenId: "demo-screen-about",
    toScreenId: "demo-screen-home",
    kind: "link",
    label: "Home",
    sourceFile: "src/components/Nav.tsx",
    sourceLine: 12,
  },
  {
    id: "demo-edge-post-home",
    fromScreenId: "demo-screen-post",
    toScreenId: "demo-screen-home",
    kind: "link",
    label: "Back",
    sourceFile: "src/app/posts/[id]/page.tsx",
    sourceLine: 28,
  },
  {
    id: "demo-edge-home-post-2",
    fromScreenId: "demo-screen-home",
    toScreenId: "demo-screen-post-2",
    kind: "link",
    label: "App Router basics",
    sourceFile: "app/page.tsx",
    sourceLine: 14,
  },
  {
    id: "demo-edge-about-post-2",
    fromScreenId: "demo-screen-about",
    toScreenId: "demo-screen-post-2",
    kind: "link",
    label: "App Router basics",
    sourceFile: "app/about/page.tsx",
    sourceLine: 13,
  },
];

async function main() {
  const mediaRoot = await resolveMediaRoot();

  await prisma.edge.deleteMany({ where: { projectId: PROJECT_ID } });
  await prisma.screen.deleteMany({ where: { projectId: PROJECT_ID } });
  await prisma.project.deleteMany({ where: { id: PROJECT_ID } });
  await prisma.user.deleteMany({ where: { id: USER_ID } });

  await prisma.user.create({
    data: {
      id: USER_ID,
      name: "Demo Viewer",
      email: "demo-viewer@example.com",
      githubId: "demo-viewer-github",
    },
  });

  await prisma.project.create({
    data: {
      id: PROJECT_ID,
      userId: USER_ID,
      repoFullName: "alandoyle26/next-app",
      installationId: "0",
      defaultBranch: "main",
      commitSha: "abcdef0123456789abcdef0123456789abcdef01",
      framework: "next-app-router",
      status: "rendered",
      isPublic: true,
    },
  });

  const shotRoot = join(root, ".storyboard-screenshots", PROJECT_ID);
  await mkdir(shotRoot, { recursive: true });

  for (const screen of screens) {
    let screenshotUrl = null;
    if (screen.media) {
      const dest = join(shotRoot, `${screen.id}.png`);
      await copyFile(join(mediaRoot, screen.media), dest);
      screenshotUrl = `file://${dest}`;
    }
    await prisma.screen.create({
      data: {
        id: screen.id,
        projectId: PROJECT_ID,
        routePath: screen.routePath,
        filePath: screen.filePath,
        kind: screen.kind,
        title: screen.title,
        caption: screen.caption,
        screenshotUrl,
        renderStatus: screen.renderStatus,
        renderError: screen.renderError,
      },
    });
  }

  for (const edge of edges) {
    await prisma.edge.create({
      data: {
        id: edge.id,
        projectId: PROJECT_ID,
        fromScreenId: edge.fromScreenId,
        toScreenId: edge.toScreenId,
        kind: edge.kind,
        label: edge.label,
        sourceFile: edge.sourceFile,
        sourceLine: edge.sourceLine,
      },
    });
  }

  console.log(`Seeded public storyboard: /s/${PROJECT_ID}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
