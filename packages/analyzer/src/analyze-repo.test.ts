import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { analyzeRepo } from "./index.js";

const fixtures = join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures");

describe("analyzeRepo", () => {
  it("returns screens and edges for basic-app", () => {
    const result = analyzeRepo(join(fixtures, "basic-app"));
    assert.ok(result.screens.length >= 3);
    assert.ok(result.edges.length >= 2);
    assert.ok(result.appDir);
  });

  it("handles dynamic-groups fixture", () => {
    const result = analyzeRepo(join(fixtures, "dynamic-groups"));
    assert.ok(result.screens.some((s) => s.routePath === "/users/[id]"));
    assert.ok(result.edges.some((e) => e.toRoute === "/pricing"));
  });

  it("handles overlays under src/app", () => {
    const result = analyzeRepo(join(fixtures, "overlays"));
    assert.ok(result.screens.some((s) => s.kind === "overlay"));
    assert.ok(result.edges.some((e) => e.toRoute === "/photo/[id]"));
  });

  it("handles navigation-patterns fixture end-to-end", () => {
    const result = analyzeRepo(join(fixtures, "navigation-patterns"));
    const kinds = new Set(result.edges.map((e) => e.kind));
    assert.ok(kinds.has("redirect"));
    assert.ok(kinds.has("form"));
    assert.ok(kinds.has("middleware"));
  });
});
