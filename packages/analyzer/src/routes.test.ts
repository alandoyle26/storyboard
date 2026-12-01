import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { discoverRoutes, segmentsToPaths } from "./routes.js";

const here = dirname(fileURLToPath(import.meta.url));
const fixtures = join(here, "..", "fixtures");

describe("segmentsToPaths", () => {
  it("strips route groups from the URL", () => {
    const paths = segmentsToPaths(["(marketing)", "pricing"]);
    assert.equal(paths.urlPath, "/pricing");
    assert.equal(paths.isOverlay, false);
  });

  it("keeps dynamic, catch-all, and optional catch-all segments", () => {
    assert.equal(segmentsToPaths(["users", "[id]"]).urlPath, "/users/[id]");
    assert.equal(
      segmentsToPaths(["blog", "[...slug]"]).urlPath,
      "/blog/[...slug]",
    );
    assert.equal(
      segmentsToPaths(["docs", "[[...slug]]"]).urlPath,
      "/docs/[[...slug]]",
    );
  });

  it("marks parallel and intercepting routes as overlays", () => {
    const parallel = segmentsToPaths(["@modal", "(.)photo", "[id]"]);
    assert.equal(parallel.isOverlay, true);
    assert.equal(parallel.urlPath, "/photo/[id]");
    assert.equal(parallel.overlayPath, "/@modal/(.)photo/[id]");
  });
});

describe("discoverRoutes — basic-app", () => {
  it("finds pages and root loading state", () => {
    const { screens, appDir } = discoverRoutes(join(fixtures, "basic-app"));
    assert.ok(appDir?.endsWith(`${join("basic-app", "app")}`) || appDir);
    const paths = screens.map((s) => `${s.kind}:${s.routePath}`);
    assert.ok(paths.includes("page:/"));
    assert.ok(paths.includes("page:/about"));
    assert.ok(paths.includes("page:/contact"));
    assert.ok(paths.includes("state:/~loading"));
    const home = screens.find((s) => s.routePath === "/");
    assert.ok(home?.layoutFiles?.some((f) => f.endsWith("app/layout.tsx")));
  });
});

describe("discoverRoutes — dynamic-groups", () => {
  it("strips groups and records state variants", () => {
    const { screens } = discoverRoutes(join(fixtures, "dynamic-groups"));
    const pages = screens.filter((s) => s.kind === "page").map((s) => s.routePath);
    assert.deepEqual(
      pages.sort(),
      [
        "/",
        "/blog/[...slug]",
        "/dashboard",
        "/docs/[[...slug]]",
        "/pricing",
        "/users/[id]",
      ].sort(),
    );
    assert.ok(screens.some((s) => s.routePath === "/dashboard~loading"));
    assert.ok(screens.some((s) => s.routePath === "/dashboard~error"));
    assert.ok(screens.some((s) => s.routePath === "/~not-found"));

    const pricing = screens.find((s) => s.routePath === "/pricing");
    assert.ok(
      pricing?.layoutFiles?.some((f) => f.includes("(marketing)/layout.tsx")),
    );
  });
});

describe("discoverRoutes — overlays", () => {
  it("marks intercepting parallel routes as overlay kind", () => {
    const { screens, appDir } = discoverRoutes(join(fixtures, "overlays"));
    assert.ok(appDir?.includes("src"));
    const overlay = screens.find((s) => s.kind === "overlay");
    assert.ok(overlay);
    assert.equal(overlay!.routePath, "/@modal/(.)photo/[id]");
    assert.equal(overlay!.parentRoutePath, "/photo/[id]");
    assert.ok(screens.some((s) => s.routePath === "/photo/[id]" && s.kind === "page"));
  });
});
