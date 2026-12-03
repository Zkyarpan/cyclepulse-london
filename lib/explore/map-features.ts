import type { CompactStation } from "@/lib/tfl/compact";

import { markerLevel, matchesFilters, relevantCount, type ExploreFilters, type MarkerLevel } from "./filters";

/**
 * Marker appearance per level, as design-token names (app/globals.css). The map
 * resolves them at runtime and the legend uses them as CSS variables, so the two
 * can't drift apart.
 *
 * "None" is drawn hollow, not just red: an empty station differs in shape as
 * well as colour, which keeps it distinguishable with colour-vision deficiency.
 * Labels use ink variants that meet 4.5:1 on their fill.
 */
export const MARKER_TOKENS: Record<MarkerLevel, { fill: string; stroke: string; text: string }> = {
  ok: { fill: "--cp-green-ink", stroke: "--cp-n-0", text: "--cp-n-0" },
  low: { fill: "--cp-low", stroke: "--cp-low-ink", text: "--cp-on-low" },
  none: { fill: "--cp-n-0", stroke: "--cp-out", text: "--cp-out-ink" },
  closed: { fill: "--cp-n-300", stroke: "--cp-n-500", text: "--cp-n-700" },
  unknown: { fill: "--cp-n-300", stroke: "--cp-n-500", text: "--cp-n-700" },
};

export interface StationFeatureProps {
  id: string;
  level: MarkerLevel;
  /** Text drawn on the marker at street zoom; empty for closed stations. */
  label: string;
}

export interface StationFeature {
  type: "Feature";
  id: number;
  geometry: { type: "Point"; coordinates: [number, number] };
  properties: StationFeatureProps;
}

export interface StationFeatureCollection {
  type: "FeatureCollection";
  features: StationFeature[];
}

export const EMPTY_COLLECTION: StationFeatureCollection = { type: "FeatureCollection", features: [] };

/** GeoJSON for the clustered station source: only stations that pass the filters. */
export function toStationFeatures(stations: CompactStation[], filters: ExploreFilters): StationFeatureCollection {
  const features: StationFeature[] = [];
  stations.forEach((s, index) => {
    if (!matchesFilters(s, filters)) return;
    const level = markerLevel(s, filters);
    const count = relevantCount(s, filters);
    features.push({
      type: "Feature",
      // Numeric ids let the map engine track features across updates.
      id: index,
      geometry: { type: "Point", coordinates: [s.lon, s.lat] },
      properties: { id: s.id, level, label: level === "closed" || count === null ? "" : String(count) },
    });
  });
  return { type: "FeatureCollection", features };
}
