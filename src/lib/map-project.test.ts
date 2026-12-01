import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { analyzeRepo } from "@storyboard/analyzer";

/**
 * Persistence helpers talk to Prisma; this test locks the analyzer → DB shape
 * contract without a live database.
 */
describe("map analysis contract", () => {
  it("produces unique routePaths suitable for Screen upsert", () => {
    const fixtures = join(
      dirname(fileURLToPath(import.meta.url)),
      "../../packages/analyzer/fixtures/navigation-patterns",
    );
    const { screens, edges } = analyzeRepo(fixtures);
    const routes = screens.map((s) => s.routePath);
    assert.equal(routes.length, new Set(routes).size);
    assert.ok(screens.every((s) => s.filePath && s.kind));
    assert.ok(edges.every((e) => e.fromRoute && e.kind));
  });
});
