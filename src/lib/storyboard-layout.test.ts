import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  canvasScreens,
  groupStateScreens,
  layoutStoryboard,
  parentRouteOfState,
  stateTypeOfRoute,
} from "./storyboard-layout";

describe("storyboard-layout helpers", () => {
  it("parses state route parents and types", () => {
    assert.equal(parentRouteOfState("/about~loading"), "/about");
    assert.equal(parentRouteOfState("/~error"), "/");
    assert.equal(parentRouteOfState("/users/[id]~not-found"), "/users/[id]");
    assert.equal(parentRouteOfState("/about"), null);
    assert.equal(stateTypeOfRoute("/about~loading"), "loading");
    assert.equal(stateTypeOfRoute("/about"), null);
  });

  it("keeps only page and overlay frames on the canvas", () => {
    const screens = [
      { id: "1", routePath: "/", kind: "page" },
      { id: "2", routePath: "/~loading", kind: "state" },
      { id: "3", routePath: "/@modal/photo", kind: "overlay" },
    ];
    assert.deepEqual(
      canvasScreens(screens).map((s) => s.id),
      ["1", "3"],
    );
  });

  it("groups state screens under parent routes", () => {
    const grouped = groupStateScreens([
      { routePath: "/", kind: "page" },
      { routePath: "/~loading", kind: "state" },
      { routePath: "/about~error", kind: "state" },
      { routePath: "/about", kind: "page" },
    ]);
    assert.equal(grouped.get("/")?.length, 1);
    assert.equal(grouped.get("/about")?.[0]?.routePath, "/about~error");
  });

  it("layouts left-to-right with / as the leftmost frame", () => {
    const screens = [
      { id: "home", routePath: "/", kind: "page" },
      { id: "about", routePath: "/about", kind: "page" },
      { id: "contact", routePath: "/contact", kind: "page" },
      { id: "loading", routePath: "/~loading", kind: "state" },
    ];
    const edges = [
      { id: "e1", fromScreenId: "home", toScreenId: "about" },
      { id: "e2", fromScreenId: "about", toScreenId: "contact" },
    ];
    const laid = layoutStoryboard(screens, edges);
    assert.equal(laid.length, 3);
    const byId = Object.fromEntries(laid.map((n) => [n.id, n]));
    assert.ok(byId.home.position.x <= byId.about.position.x);
    assert.ok(byId.about.position.x <= byId.contact.position.x);
    const minX = Math.min(...laid.map((n) => n.position.x));
    assert.equal(byId.home.position.x, minX);
  });

  it("keeps roomy board gaps between ranks", () => {
    const screens = [
      { id: "home", routePath: "/", kind: "page" },
      { id: "about", routePath: "/about", kind: "page" },
    ];
    const edges = [{ id: "e1", fromScreenId: "home", toScreenId: "about" }];
    const laid = layoutStoryboard(screens, edges);
    const byId = Object.fromEntries(laid.map((n) => [n.id, n]));
    const gap = byId.about.position.x - byId.home.position.x;
    // Frame width (300) + ranksep (~280) should leave generous space.
    assert.ok(gap >= 520, `expected roomy gap, got ${gap}`);
  });
});
