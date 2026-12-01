import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { analyzeRepo } from "./index.js";

const fixtures = join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures");

describe("edge discovery — form actions", () => {
  it("resolves string form action and server action redirect", () => {
    const { edges } = analyzeRepo(join(fixtures, "navigation-patterns"));
    const stringAction = edges.find(
      (e) =>
        e.fromRoute === "/" &&
        e.toRoute === "/items" &&
        e.kind === "form" &&
        e.label === "form action",
    );
    const serverAction = edges.find(
      (e) =>
        e.fromRoute === "/" &&
        e.toRoute === "/items" &&
        e.kind === "form" &&
        e.label?.includes("createItem"),
    );
    assert.ok(stringAction, "string form action → /items");
    assert.ok(serverAction, "server action createItem redirects → /items");
  });
});
