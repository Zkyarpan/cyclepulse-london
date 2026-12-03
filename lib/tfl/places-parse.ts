import { distanceMetres } from "@/lib/explore/distance";

export interface PlaceMatch {
  /** TfL StopPoint id. */
  id: string;
  name: string;
  lat: number;
  lon: number;
  modes: string[];
}

/** Greater London with a margin (same frame as the Explore map). */
const BOUNDS = { south: 51.2, north: 51.8, west: -0.75, east: 0.5 };
const RAIL = new Set(["tube", "national-rail", "overground", "dlr", "elizabeth-line"]);

/** Tidy TfL's stop names: "Hyde Park Corner Underground Station" → "Hyde Park Corner". */
export function tidyPlaceName(name: string): string {
  return name
    .replace(/\s+\((?:London|Merseyside)\)$/i, "")
    .replace(/\s+(Underground|Rail|DLR|Overground)\s+Station$/i, "")
    .replace(/\s+Station$/i, "")
    .trim();
}

/**
 * Validate and normalise a StopPoint search payload. Keeps matches inside
 * Greater London, puts rail/tube hubs first, and merges stops with the same
 * tidy name within 400 m (bus stop pairs on either side of a road).
 */
export function parsePlaceMatches(payload: unknown): PlaceMatch[] {
  if (!payload || typeof payload !== "object" || !Array.isArray((payload as { matches?: unknown }).matches)) {
    throw new Error("TfL place search returned an unexpected payload");
  }
  const out: PlaceMatch[] = [];
  for (const m of (payload as { matches: unknown[] }).matches) {
    if (!m || typeof m !== "object") continue;
    const r = m as Record<string, unknown>;
    const { id, name, lat, lon } = r;
    if (typeof id !== "string" || typeof name !== "string" || typeof lat !== "number" || typeof lon !== "number") continue;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    if (lat < BOUNDS.south || lat > BOUNDS.north || lon < BOUNDS.west || lon > BOUNDS.east) continue;
    const modes = Array.isArray(r.modes) ? r.modes.filter((x): x is string => typeof x === "string") : [];
    out.push({ id, name: tidyPlaceName(name), lat, lon, modes });
  }
  const rank = (p: PlaceMatch) => (p.id.startsWith("HUB") ? 0 : p.modes.some((x) => RAIL.has(x)) ? 1 : 2);
  out.sort((a, b) => rank(a) - rank(b));
  const merged: PlaceMatch[] = [];
  for (const p of out) {
    if (merged.some((q) => q.name.toLowerCase() === p.name.toLowerCase() && distanceMetres(q, p) < 400)) continue;
    merged.push(p);
  }
  return merged.slice(0, 5);
}
