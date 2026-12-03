/**
 * Packed network encoding for the landing-page map.
 *
 * The map needs ~800 points with counts, not names. Sending them as JSON objects
 * cost ~300 bytes per station in the RSC payload; this packs each station into
 * ~24 bytes: "id36,x,y,bikes,eBikes,emptyDocks,totalDocks,operational" joined by ";".
 * x/y are pre-projected integer viewBox coordinates. Names and other details load
 * lazily from /api/stations when the user interacts.
 */
import { LONDON_NETWORK_BOUNDS, project } from "@/lib/geo/projection";

import type { CompactStation } from "./compact";
import type { Station } from "./types";

export interface PackedPoint {
  id: string;
  x: number;
  y: number;
  bikes: number;
  eBikes: number | null;
  emptyDocks: number;
  totalDocks: number;
  operational: boolean;
}

const PREFIX = "BikePoints_";

function packId(id: string): string {
  if (id.startsWith(PREFIX)) {
    const n = Number(id.slice(PREFIX.length));
    if (Number.isInteger(n) && n >= 0) return n.toString(36);
  }
  // Fallback for any unexpected id shape: keep it verbatim, escaped.
  return `~${encodeURIComponent(id)}`;
}

function unpackId(s: string): string {
  return s.startsWith("~") ? decodeURIComponent(s.slice(1)) : `${PREFIX}${parseInt(s, 36)}`;
}

export function packStations(stations: Station[], width: number, height: number): string {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new TypeError(`packStations: invalid frame ${String(width)}×${String(height)}`);
  }
  return stations
    .map((s) => {
      const [x, y] = project(s.lat, s.lon, LONDON_NETWORK_BOUNDS, width, height);
      const op = s.installed && !s.locked ? 1 : 0;
      return [packId(s.id), Math.round(x), Math.round(y), s.bikes, s.eBikes ?? "", s.emptyDocks, s.totalDocks, op].join(",");
    })
    .join(";");
}

export function unpackStations(packed: string): PackedPoint[] {
  if (!packed) return [];
  return packed.split(";").map((row) => {
    const [id, x, y, bikes, eBikes, empty, total, op] = row.split(",");
    return {
      id: unpackId(id),
      x: Number(x),
      y: Number(y),
      bikes: Number(bikes),
      eBikes: eBikes === "" ? null : Number(eBikes),
      emptyDocks: Number(empty),
      totalDocks: Number(total),
      operational: op === "1",
    };
  });
}

/** Shape used by UI that only needs names (e.g. a selected-station card). */
export type StationLabel = Pick<CompactStation, "id" | "name" | "area">;
