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
  it("counts views, unique visitors, top screens, paths, and edge heat", () => {
    const home = "demo-analytics-home";
    const about = "demo-analytics-about";
    const post = "demo-analytics-post";
    const settings = "demo-analytics-settings";
    const sessions = buildDemoSeedSessions("demo-analytics", [
      home,
      about,
      post,
      settings,
    ]);
    const routes = new Map([
      [home, "/"],
      [about, "/about"],
      [post, "/posts/[id]"],
      [settings, "/settings"],
    ]);

    const summary = summarizeSessions(
      "demo-analytics",
      sessions,
      routes,
      "memory",
    );

    // 210 + 60 + 30 + 20 bounce
    assert.equal(summary.views, 320);
    assert.equal(summary.uniqueViewers, 320);
    assert.ok(summary.topScreens[0]?.count >= summary.topScreens[1]?.count);
    assert.equal(summary.topPaths[0]?.label, "/ → /about → /");
    assert.equal(summary.topPaths[0]?.count, 150);

    const homeAbout = summary.edgeHeat.find(
      (e) => e.fromScreenId === home && e.toScreenId === about,
    );
    assert.ok(homeAbout);
    assert.equal(homeAbout!.count, 210);
    assert.equal(homeAbout!.fromShare, 0.7);

    const homeHeat = summary.screenHeat.find((s) => s.screenId === home);
    assert.ok(homeHeat);
    assert.equal(homeHeat!.outbound, 300);
  });
});
