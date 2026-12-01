import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { analyzeRepo } from "./index.js";

const fixtures = join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures");

describe("edge discovery — router.push / replace", () => {
  it("finds client router navigation", () => {
    const { edges } = analyzeRepo(join(fixtures, "navigation-patterns"));
    const push = edges.find(
      (e) =>
        e.fromRoute === "/" &&
        e.toRoute === "/dashboard" &&
        e.label === "router.push",
    );
    const replace = edges.find(
      (e) =>
        e.fromRoute === "/" &&
        e.toRoute === "/login" &&
        e.label === "router.replace",
    );
    assert.ok(push, "router.push → /dashboard");
    assert.ok(replace, "router.replace → /login");
    assert.equal(push!.kind, "redirect");
    assert.ok(push!.sourceFile?.endsWith("app/page.tsx"));
  });
});
