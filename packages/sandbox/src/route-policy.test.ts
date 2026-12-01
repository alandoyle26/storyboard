import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { decidePlaywrightRoute } from "./route-policy";

describe("decidePlaywrightRoute", () => {
  it("allows localhost and blocks external", () => {
    assert.equal(
      decidePlaywrightRoute("http://127.0.0.1:3000/api").action,
      "allow",
    );
    assert.equal(
      decidePlaywrightRoute("http://localhost:3000/_next/static/x.js").action,
      "allow",
    );
    const blocked = decidePlaywrightRoute("https://api.example.com/v1");
    assert.equal(blocked.action, "block");
  });

  it("can stub non-localhost", () => {
    const stub = decidePlaywrightRoute("https://api.example.com/v1", {
      stubNonLocalhost: true,
    });
    assert.equal(stub.action, "stub");
  });
});
