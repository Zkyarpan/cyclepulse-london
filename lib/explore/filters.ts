import { availabilityLevel, type AvailabilityLevel, type AvailabilityMode } from "@/lib/availability";
import type { CompactStation } from "@/lib/tfl/compact";

import { distanceMetres, type LatLon } from "./distance";

export type ExploreMode = AvailabilityMode;

/** Minimum available count to show a station. 4 matches the "plenty" level (LOW_MAX + 1). */
export const MIN_COUNT_OPTIONS = [0, 1, 4] as const;
export type MinCount = (typeof MIN_COUNT_OPTIONS)[number];

export interface ExploreFilters {
  mode: ExploreMode;
  /** Bikes mode only: count e-bikes instead of all bikes. */
  ebikesOnly: boolean;
  min: MinCount;
}

export const DEFAULT_FILTERS: ExploreFilters = { mode: "bikes", ebikesOnly: false, min: 0 };

/** E-bikes only applies when looking for a bike. */
export function ebikesActive(f: ExploreFilters): boolean {
  return f.mode === "bikes" && f.ebikesOnly;
}

/**
 * The number that matters for the current view: bikes, e-bikes or free docks.
 * Null when TfL didn't report it (some stations omit e-bike counts); unknown is
 * never treated as zero.
 */
export function relevantCount(s: CompactStation, f: ExploreFilters): number | null {
  if (f.mode === "docks") return s.emptyDocks;
  return ebikesActive(f) ? s.eBikes : s.bikes;
}

/** Visual state of a station marker. */
export type MarkerLevel = AvailabilityLevel | "closed" | "unknown";

export function markerLevel(s: CompactStation, f: ExploreFilters): MarkerLevel {
  if (!s.operational) return "closed";
  const count = relevantCount(s, f);
  return count === null ? "unknown" : availabilityLevel(count);
}

/**
 * Whether a station passes the filters. With no filters set every station is
 * shown, closed ones included (drawn grey), so the map never hides the network.
 */
export function matchesFilters(s: CompactStation, f: ExploreFilters): boolean {
  const ebikes = ebikesActive(f);
  if (f.min === 0 && !ebikes) return true;
  if (!s.operational) return false;
  const count = relevantCount(s, f);
  if (count === null) return false;
  return count >= (ebikes ? Math.max(1, f.min) : f.min);
}

export interface RankedStation {
  station: CompactStation;
  /** Straight-line metres from the reference point, or null without one. */
  distance: number | null;
}

/** Stations sorted by straight-line distance from `from`, or by name without a location. */
export function rankStations(stations: CompactStation[], from: LatLon | null): RankedStation[] {
  if (!from) {
    return stations
      .map((station) => ({ station, distance: null }))
      .sort((a, b) => a.station.name.localeCompare(b.station.name, "en-GB"));
  }
  return stations
    .map((station) => ({ station, distance: distanceMetres(from, station) }))
    .sort((a, b) => a.distance - b.distance);
}
