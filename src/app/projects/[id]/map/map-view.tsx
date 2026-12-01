"use client";

import dynamic from "next/dynamic";
import type { MapEdge, MapScreen } from "./map-canvas";

const MapCanvas = dynamic(
  () => import("./map-canvas").then((m) => m.MapCanvas),
  {
    ssr: false,
    loading: () => <p className="text-sm text-muted">Loading flow map…</p>,
  },
);

export function MapView({
  screens,
  edges,
}: {
  screens: MapScreen[];
  edges: MapEdge[];
}) {
  return <MapCanvas screens={screens} edges={edges} />;
}
