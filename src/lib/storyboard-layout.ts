/**
 * Roomy left-to-right layout for storyboard patches on an open board.
 * Entry route `/` is ranked first when present; spacing stays spatial
 * (patch-editor density), not a tight film strip.
 */

import dagre from "@dagrejs/dagre";

export type LayoutScreen = {
  id: string;
  routePath: string;
  kind: string;
};

export type LayoutEdge = {
  id: string;
  fromScreenId: string;
  toScreenId: string | null;
};

export type LaidOutNode = {
  id: string;
  position: { x: number; y: number };
  width: number;
  height: number;
};

/** Patch footprint on the board (title bar + screenshot). */
export const FRAME_WIDTH = 300;
export const FRAME_HEIGHT = 236;

const STATE_SUFFIX_RE = /~(loading|error|not-found)$/;

/** Parent page route for a state variant (`/about~loading` → `/about`). */
export function parentRouteOfState(routePath: string): string | null {
  const match = STATE_SUFFIX_RE.exec(routePath);
  if (!match) return null;
  const parent = routePath.slice(0, -match[0].length);
  return parent.length > 0 ? parent : "/";
}

/** State type suffix for a state route, if any. */
export function stateTypeOfRoute(
  routePath: string,
): "loading" | "error" | "not-found" | null {
  const match = STATE_SUFFIX_RE.exec(routePath);
  return (match?.[1] as "loading" | "error" | "not-found" | undefined) ?? null;
}

/** Frames shown on the canvas (pages + overlays; states live in the panel). */
export function canvasScreens(screens: LayoutScreen[]): LayoutScreen[] {
  return screens.filter((s) => s.kind === "page" || s.kind === "overlay");
}

/**
 * Compute LTR positions with board-like gaps. Prefers `/` as the leftmost
 * rank by clearing artificial predecessors and ranking sources on the left.
 */
export function layoutStoryboard(
  screens: LayoutScreen[],
  edges: LayoutEdge[],
  opts: { nodeWidth?: number; nodeHeight?: number } = {},
): LaidOutNode[] {
  const width = opts.nodeWidth ?? FRAME_WIDTH;
  const height = opts.nodeHeight ?? FRAME_HEIGHT;
  const nodes = canvasScreens(screens);
  if (nodes.length === 0) return [];

  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: "LR",
    // Roomy board spacing — not a tight film strip.
    nodesep: 140,
    ranksep: 280,
    marginx: 80,
    marginy: 80,
  });

  const ids = new Set(nodes.map((n) => n.id));
  for (const node of nodes) {
    g.setNode(node.id, { width, height });
  }

  for (const edge of edges) {
    if (!edge.toScreenId) continue;
    if (!ids.has(edge.fromScreenId) || !ids.has(edge.toScreenId)) continue;
    if (edge.fromScreenId === edge.toScreenId) continue;
    g.setEdge(edge.fromScreenId, edge.toScreenId);
  }

  // Ensure `/` is a source when present so dagre places it on the left.
  const entry = nodes.find((n) => n.routePath === "/");
  if (entry) {
    const preds = g.predecessors(entry.id) ?? [];
    for (const pred of preds) {
      g.removeEdge(pred, entry.id);
    }
  }

  dagre.layout(g);

  const laidOut: LaidOutNode[] = nodes.map((node) => {
    const pos = g.node(node.id);
    return {
      id: node.id,
      width,
      height,
      position: {
        x: (pos?.x ?? 0) - width / 2,
        y: (pos?.y ?? 0) - height / 2,
      },
    };
  });

  // Stable tie-break: if `/` exists, shift so it is the leftmost column.
  if (entry) {
    const entryNode = laidOut.find((n) => n.id === entry.id);
    if (entryNode) {
      const minX = Math.min(...laidOut.map((n) => n.position.x));
      if (entryNode.position.x > minX) {
        const delta = entryNode.position.x - minX;
        entryNode.position = {
          x: minX,
          y: entryNode.position.y,
        };
        // Nudge anything that collided into the entry slot slightly right.
        for (const other of laidOut) {
          if (other.id === entry.id) continue;
          if (
            Math.abs(other.position.x - minX) < 8 &&
            Math.abs(other.position.y - entryNode.position.y) < height
          ) {
            other.position = {
              x: other.position.x + delta + rankGap(),
              y: other.position.y,
            };
          }
        }
      }
    }
  }

  // Light vertical stagger so the board feels spatial, not a ruler strip.
  applyBoardStagger(laidOut, height);

  return laidOut;
}

function rankGap(): number {
  return 280;
}

/**
 * Alternate a soft vertical offset by left-to-right column so frames
 * sit on a board rather than a single baseline.
 */
function applyBoardStagger(laidOut: LaidOutNode[], height: number): void {
  if (laidOut.length <= 1) return;
  const sorted = [...laidOut].sort((a, b) => a.position.x - b.position.x);
  const stagger = Math.round(height * 0.18);
  let column = -1;
  let lastX = Number.NEGATIVE_INFINITY;
  for (const node of sorted) {
    if (node.position.x - lastX > 40) {
      column += 1;
      lastX = node.position.x;
    }
    const offset = column % 2 === 0 ? 0 : stagger;
    node.position = {
      x: node.position.x,
      y: node.position.y + offset,
    };
  }
}

/** Group state-variant screens under their parent page route. */
export function groupStateScreens<T extends { routePath: string; kind: string }>(
  screens: T[],
): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const screen of screens) {
    if (screen.kind !== "state") continue;
    const parent = parentRouteOfState(screen.routePath);
    if (!parent) continue;
    const list = map.get(parent) ?? [];
    list.push(screen);
    map.set(parent, list);
  }
  return map;
}
