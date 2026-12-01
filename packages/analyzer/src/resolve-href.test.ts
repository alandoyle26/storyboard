import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isExternalHref,
  matchRoutePattern,
  normalizeHref,
  resolveHref,
} from "./resolve-href.js";
import type { AnalyzedScreen } from "./types.js";

const screens: AnalyzedScreen[] = [
  { routePath: "/", filePath: "app/page.tsx", kind: "page" },
  { routePath: "/about", filePath: "app/about/page.tsx", kind: "page" },
  { routePath: "/users/[id]", filePath: "app/users/[id]/page.tsx", kind: "page" },
  {
    routePath: "/blog/[...slug]",
    filePath: "app/blog/[...slug]/page.tsx",
    kind: "page",
  },
];

describe("normalizeHref", () => {
  it("resolves relative paths against fromRoute", () => {
    assert.equal(normalizeHref("about", "/"), "/about");
    assert.equal(normalizeHref("../about", "/users/[id]"), "/about");
  });

  it("strips query and hash", () => {
    assert.equal(normalizeHref("/about?x=1#y", "/"), "/about");
  });
});

describe("matchRoutePattern", () => {
  it("matches dynamic and catch-all segments", () => {
    assert.equal(matchRoutePattern("/users/[id]", "/users/42"), true);
    assert.equal(matchRoutePattern("/blog/[...slug]", "/blog/a/b"), true);
    assert.equal(matchRoutePattern("/about", "/contact"), false);
  });
});

describe("resolveHref", () => {
  it("resolves internal, external, and unknown targets", () => {
    assert.equal(resolveHref("/about", "/", screens).kind, "internal");
    assert.equal(resolveHref("/users/9", "/", screens).routePath, "/users/[id]");
    assert.equal(isExternalHref("https://example.com"), true);
    assert.equal(resolveHref("https://example.com", "/", screens).kind, "external");
    assert.equal(resolveHref("/missing", "/", screens).kind, "unknown");
  });
});
