import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { unstable_rethrow } from "next/navigation";

import { parsePlaceMatches, type PlaceMatch } from "./places-parse";

const TIMEOUT_MS = 8_000;
const MODES = "tube,national-rail,overground,dlr,elizabeth-line,bus";

/**
 * Resolve a London place name ("London Bridge", "Hyde Park") with TfL's
 * StopPoint search. Results are real TfL stop locations, clipped to Greater
 * London and de-duplicated. Cached for a day per query: stop locations rarely move.
 */
async function searchPlacesCached(query: string): Promise<PlaceMatch[]> {
  "use cache";
  cacheLife("days");
  cacheTag("tfl-places");

  const url = new URL(`https://api.tfl.gov.uk/StopPoint/Search/${encodeURIComponent(query)}`);
  url.searchParams.set("modes", MODES);
  url.searchParams.set("maxResults", "12");
  if (process.env.TFL_APP_KEY) url.searchParams.set("app_key", process.env.TFL_APP_KEY);

  const res = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`TfL place search responded with HTTP ${res.status}`);
  return parsePlaceMatches(await res.json());
}

export type PlaceSearchResult = { ok: true; places: PlaceMatch[] } | { ok: false; message: string };

export async function searchPlaces(query: string): Promise<PlaceSearchResult> {
  try {
    return { ok: true, places: await searchPlacesCached(query.trim().toLowerCase()) };
  } catch (error) {
    unstable_rethrow(error);
    console.error(`[tfl] place search failed: ${error instanceof Error ? error.message : "unknown"}`);
    return { ok: false, message: "Place search is temporarily unavailable from TfL." };
  }
}

