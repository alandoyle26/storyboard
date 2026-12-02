import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildDemoSeedSessions,
  collapsePath,
  pathFromEvents,
  summarizeSessions,
} from "./aggregate";
import type { StoredFlowEvent } from "./types";

describe("collapsePath", () => {
  it("removes consecutive duplicates", () => {
    assert.deepEqual(collapsePath(["a", "a", "b", "b", "a"]), ["a", "b", "a"]);
  });
});

describe("pathFromEvents", () => {
  it("orders focus and traverse into a screen path", () => {
    const base = {
      id: "e",
      sessionId: "s",
      projectId: "p",
      edgeId: null as string | null,
    };
    const events: StoredFlowEvent[] = [
      {
        ...base,
        id: "1",
        type: "view_open",
        screenId: null,
        fromScreenId: null,
        toScreenId: null,
        pathIndex: null,
        createdAt: new Date(1),
      },
      {
        ...base,
        id: "2",
        type: "screen_focus",
        screenId: "home",
        fromScreenId: null,
        toScreenId: null,
        pathIndex: 0,
        createdAt: new Date(2),
      },
      {
        ...base,
        id: "3",
        type: "edge_traverse",
        screenId: null,
        fromScreenId: "home",
        toScreenId: "about",
        pathIndex: 1,
        createdAt: new Date(3),
      },
      {
        ...base,
        id: "4",
        type: "screen_focus",
        screenId: "about",
        fromScreenId: null,
        toScreenId: null,
        pathIndex: 2,
        createdAt: new Date(4),
      },
    ];

    assert.deepEqual(pathFromEvents(events), ["home", "about"]);
  });
});

describe("summarizeSessions", () => {
  it("counts views, unique visitors, top screens and paths", () => {
    const sessions = buildDemoSeedSessions("demo-analytics", [
      "demo-analytics-home",
      "demo-analytics-about",
      "demo-analytics-post",
      "demo-analytics-settings",
    ]);
    const routes = new Map([
      ["demo-analytics-home", "/"],
      ["demo-analytics-about", "/about"],
      ["demo-analytics-post", "/posts/[id]"],
      ["demo-analytics-settings", "/settings"],
    ]);

    const summary = summarizeSessions(
      "demo-analytics",
      sessions,
      routes,
      "memory",
    );

    assert.equal(summary.views, 11);
    assert.equal(summary.uniqueViewers, 11);
    assert.ok(summary.topScreens[0]?.count >= summary.topScreens[1]?.count);
    assert.equal(summary.topPaths[0]?.label, "/ → /about → /");
    assert.equal(summary.topPaths[0]?.count, 5);
  });
});
