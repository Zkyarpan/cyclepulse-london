import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { cache } from "react";

import { parseBikePointResponse } from "./parse";
import type { LiveNetwork, LiveNetworkResult } from "./types";

export const TFL_BIKEPOINT_URL = "https://api.tfl.gov.uk/BikePoint";
const TIMEOUT_MS = 10_000;

class TflError extends Error {
  constructor(
    readonly kind: "timeout" | "upstream" | "invalid" | "network",
    message: string,
  ) {
    super(message);
    this.name = "TflError";
  }
}

/**
 * Fetch every docking station from TfL, validated and normalised.
 *
 * Cached server-side with the `live` profile (next.config.ts): fresh for 60 s,
 * served stale-while-revalidate for up to 4 minutes. Because `expire` is under
 * five minutes, Next.js never bakes this into a prerendered page, so live counts
 * are resolved per request (from this cache), never frozen at build time.
 *
 * Failures throw, and thrown errors are not cached, so a TfL outage doesn't pin
 * an error for the cache lifetime.
 */
async function fetchLiveNetwork(): Promise<LiveNetwork> {
  "use cache";
  cacheLife("live");
  cacheTag("tfl-bikepoint");

  const headers: HeadersInit = { Accept: "application/json" };
  const url = new URL(TFL_BIKEPOINT_URL);
  // Optional: a TfL app key raises the rate limit. Never exposed to the client.
  if (process.env.TFL_APP_KEY) url.searchParams.set("app_key", process.env.TFL_APP_KEY);

  let res: Response;
  try {
    res = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (error) {
    const isTimeout = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    throw new TflError(isTimeout ? "timeout" : "network", isTimeout ? "TfL did not respond in time" : "Could not reach TfL");
  }
  if (!res.ok) throw new TflError("upstream", `TfL responded with HTTP ${res.status}`);

  let payload: unknown;
  try {
    payload = await res.json();
  } catch {
    throw new TflError("invalid", "TfL returned malformed JSON");
  }

  const network = parseBikePointResponse(payload, new Date());
  if (network.stations.length === 0) throw new TflError("invalid", "TfL returned no valid stations");
  return network;
}

/**
 * Safe wrapper: never throws; returns a discriminated result for the UI.
 * React `cache` dedupes calls within one render, so several sections can ask
 * for live data without triggering parallel TfL requests on a cold cache.
 */
export const getLiveNetwork = cache(async function getLiveNetwork(): Promise<LiveNetworkResult> {
  try {
    return { ok: true, data: await fetchLiveNetwork() };
  } catch (error) {
    // Let Next.js's own control-flow signals (e.g. prerender postponement) pass through.
    unstable_rethrow(error);
    // Errors crossing the cache boundary lose their class; recover the kind from the message.
    const message = error instanceof Error ? error.message : "Unknown error";
    const kind = /in time/.test(message)
      ? "timeout"
      : /HTTP/.test(message)
        ? "upstream"
        : /malformed|no valid/.test(message)
          ? "invalid"
          : "network";
    console.error(`[tfl] live network unavailable: ${message}`);
    return { ok: false, error: kind, message: "Live availability is temporarily unavailable from TfL." };
  }
});
