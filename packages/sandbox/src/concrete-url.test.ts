import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  resolveConcretePath,
  buildConcreteUrl,
  isScreenshotableRoute,
  defaultParamValue,
} from "./concrete-url";

describe("resolveConcretePath", () => {
  it("fills dynamic and catch-all segments", () => {
    assert.equal(resolveConcretePath("/"), "/");
    assert.equal(resolveConcretePath("/about"), "/about");
    assert.equal(resolveConcretePath("/users/[id]"), "/users/1");
    assert.equal(resolveConcretePath("/blog/[...slug]"), "/blog/example");
    assert.equal(resolveConcretePath("/docs/[[...slug]]"), "/docs/example");
    assert.equal(
      resolveConcretePath("/users/[id]", { id: "42" }),
      "/users/42",
    );
  });

  it("buildConcreteUrl joins base", () => {
    assert.equal(
      buildConcreteUrl("http://127.0.0.1:3000", "/users/[id]"),
      "http://127.0.0.1:3000/users/1",
    );
  });

  it("skips non-page kinds", () => {
    assert.equal(isScreenshotableRoute("/x", "state").ok, false);
    assert.equal(isScreenshotableRoute("/x", "overlay").ok, false);
    assert.equal(isScreenshotableRoute("__middleware__", "page").ok, false);
    assert.equal(isScreenshotableRoute("/x", "page").ok, true);
  });

  it("defaultParamValue is deterministic", () => {
    assert.equal(defaultParamValue("id"), "1");
    assert.equal(defaultParamValue("slug"), "example");
  });
});
