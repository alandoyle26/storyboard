import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { analyzeRepo } from "./index.js";

const fixtures = join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures");

describe("edge discovery — Link and <a href>", () => {
  it("collects Link, anchor, nested component links, and external", () => {
    const { edges } = analyzeRepo(join(fixtures, "basic-app"));
    const linkEdges = edges.filter((e) => e.kind === "link" || e.kind === "external");

    assert.ok(
      linkEdges.some(
        (e) => e.fromRoute === "/" && e.toRoute === "/about" && e.kind === "link",
      ),
      "home → about via Link",
    );
    assert.ok(
      linkEdges.some(
        (e) => e.fromRoute === "/" && e.toRoute === "/contact" && e.kind === "link",
      ),
      "home → contact via <a>",
    );
    assert.ok(
      linkEdges.some((e) => e.kind === "external" && e.rawTarget?.includes("example.com")),
      "external example.com",
    );
    assert.ok(
      linkEdges.some(
        (e) =>
          e.fromRoute === "/" &&
          e.toRoute === "/about" &&
          e.sourceFile?.includes("Nav.tsx"),
      ),
      "nested Nav.tsx link followed via imports",
    );
    assert.ok(
      linkEdges.some((e) => e.fromRoute === "/about" && e.toRoute === "/"),
      "about → home",
    );
    assert.ok(linkEdges.every((e) => e.sourceFile && e.sourceLine));
  });
});
