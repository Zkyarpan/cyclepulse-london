"use client";

import type { CompactNetwork } from "./compact";

/**
 * Client-side loader for /api/stations, shared by the command palette and the
 * landing map so the payload is fetched at most once per 30 s per tab.
 */
const TTL_MS = 30_000;
let inflight: Promise<CompactNetwork> | null = null;
let loadedAt = 0;

/**
 * @param fresh Skip the per-tab reuse window (auto-refresh, retry). The server
 *   still answers from its own 60 s cache, so this never adds TfL requests.
 */
export function loadStations({ fresh = false }: { fresh?: boolean } = {}): Promise<CompactNetwork> {
  if (inflight && !fresh && Date.now() - loadedAt < TTL_MS) return inflight;
  loadedAt = Date.now();
  inflight = fetch("/api/stations", fresh ? { cache: "no-cache" } : undefined)
    .then(async (res) => {
      if (!res.ok) throw new Error(`Stations request failed (${res.status})`);
      return (await res.json()) as CompactNetwork;
    })
    .catch((error: unknown) => {
      inflight = null; // allow an immediate retry
      throw error;
    });
  return inflight;
}
