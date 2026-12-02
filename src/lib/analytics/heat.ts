import type { EdgeHeatStat, ScreenHeatStat } from "./types";

/** Quiet cable → popular green. Intensity is relative to the hottest edge. */
export function heatStroke(
  share: number,
  maxShare: number,
  muted = "#6a7180",
): string {
  const t = maxShare > 0 ? Math.min(1, Math.max(0, share / maxShare)) : 0;
  if (t <= 0) return muted;
  // #6a7180 → #2ecc71
  const r = Math.round(106 + (46 - 106) * t);
  const g = Math.round(113 + (204 - 113) * t);
  const b = Math.round(128 + (113 - 128) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

export function heatStrokeWidth(share: number, maxShare: number): number {
  const t = maxShare > 0 ? Math.min(1, Math.max(0, share / maxShare)) : 0;
  return 1.35 + t * 2.4;
}

export function formatCount(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
  return String(n);
}

export function formatPercent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

export function edgeHeatLookup(
  edgeHeat: EdgeHeatStat[],
): Map<string, EdgeHeatStat> {
  const map = new Map<string, EdgeHeatStat>();
  for (const row of edgeHeat) {
    map.set(`${row.fromScreenId}>${row.toScreenId}`, row);
    if (row.edgeId) map.set(row.edgeId, row);
  }
  return map;
}

export function screenHeatLookup(
  screenHeat: ScreenHeatStat[],
): Map<string, ScreenHeatStat> {
  return new Map(screenHeat.map((row) => [row.screenId, row]));
}

export function maxEdgeShare(edgeHeat: EdgeHeatStat[]): number {
  let max = 0;
  for (const row of edgeHeat) {
    if (row.share > max) max = row.share;
  }
  return max;
}
