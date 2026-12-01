import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { analyzeRepo } from "./index.js";

const fixtures = join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures");

describe("edge discovery — middleware", () => {
  it("records NextResponse.redirect as a global middleware edge", () => {
    const { screens, edges } = analyzeRepo(join(fixtures, "navigation-patterns"));
    assert.ok(screens.some((s) => s.routePath === "__middleware__"));
    const edge = edges.find(
      (e) =>
        e.fromRoute === "__middleware__" &&
        e.toRoute === "/login" &&
        e.kind === "middleware",
    );
    assert.ok(edge);
    assert.equal(edge!.sourceFile, "middleware.ts");
    assert.ok(edge!.sourceLine && edge!.sourceLine > 0);
  });
});
