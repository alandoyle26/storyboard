import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildConcreteUrl,
  decidePlaywrightRoute,
  isScreenshotableRoute,
} from "@storyboard/sandbox";

/**
 * Contract tests for the render pipeline shape without Prisma or Docker.
 */
describe("render pipeline contract", () => {
  it("builds concrete screenshot URLs for dynamic routes", () => {
    assert.equal(
      buildConcreteUrl("http://127.0.0.1:3000", "/users/[id]"),
      "http://127.0.0.1:3000/users/1",
    );
  });

  it("skips state/overlay/middleware in v1", () => {
    assert.equal(isScreenshotableRoute("/x", "state").ok, false);
    assert.equal(isScreenshotableRoute("/x", "overlay").ok, false);
    assert.equal(isScreenshotableRoute("__middleware__", "page").ok, false);
  });

  it("blocks non-localhost playwright routes", () => {
    assert.equal(
      decidePlaywrightRoute("https://example.com/api").action,
      "block",
    );
    assert.equal(
      decidePlaywrightRoute("http://127.0.0.1:3000/").action,
      "allow",
    );
  });
});
