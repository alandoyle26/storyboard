import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { analyzeRepo } from "./index.js";

const fixtures = join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures");

describe("edge discovery — redirect()", () => {
  it("finds next/navigation redirect in a page", () => {
    const { edges } = analyzeRepo(join(fixtures, "navigation-patterns"));
    const edge = edges.find(
      (e) =>
        e.fromRoute === "/login" &&
        e.toRoute === "/dashboard" &&
        e.kind === "redirect" &&
        e.label === "redirect",
    );
    assert.ok(edge);
    assert.ok(edge!.sourceFile?.includes("login/page.tsx"));
    assert.ok(edge!.sourceLine && edge!.sourceLine > 0);
  });
});
