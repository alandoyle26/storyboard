import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formatCount, formatPercent, heatStroke, heatStrokeWidth } from "./heat";

describe("heatStroke", () => {
  it("returns muted at zero intensity", () => {
    assert.equal(heatStroke(0, 0.5), "#6a7180");
  });

  it("returns greener at full relative intensity", () => {
    assert.equal(heatStroke(0.5, 0.5), "rgb(46, 204, 113)");
  });
});

describe("heatStrokeWidth", () => {
  it("scales with relative share", () => {
    assert.ok(heatStrokeWidth(0.5, 0.5) > heatStrokeWidth(0.1, 0.5));
  });
});

describe("format helpers", () => {
  it("formats counts and percents", () => {
    assert.equal(formatCount(300), "300");
    assert.equal(formatCount(1500), "1.5k");
    assert.equal(formatPercent(0.7), "70%");
  });
});
