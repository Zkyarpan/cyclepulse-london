/**
 * Tool registry. Each tool has a validated input schema, a kind (which drives
 * the run status: "fetch" → Fetching, "analyse" → Analysing) and a factual
 * one-line summary of what it actually did. Documented in TOOL_REGISTRY.md.
 */
import { z } from "zod";

import { distanceMetres, formatDistance } from "@/lib/explore/distance";
import { formatLondonTime } from "@/lib/format";
import type { HistorySummary } from "@/lib/historical/summary";
import { BACKUP_RADIUS_M, rankStations, type RankResult, type ScoredStation } from "@/lib/recommend/engine";
import { searchStations } from "@/lib/search";
import type { CompactNetwork, CompactStation } from "@/lib/tfl/compact";

import { placeRefSchema } from "./intent";
import type { AgentEnv, AgentMemory, JourneyLeg, Place } from "./types";

export interface ToolContext {
  env: AgentEnv;
  memory: AgentMemory;
  signal: AbortSignal;
}

export interface Tool<I, O> {
  name: string;
  title: string;
  kind: "fetch" | "analyse" | "local";
  input: z.ZodType<I>;
  /** Extra attempts after a failure (fetch tools only). */
  retries?: number;
  run(input: I, ctx: ToolContext): Promise<O>;
  summarise(output: O, input: I): string;
}

/** A tool error the user can act on (shown as-is). Other errors are reported generically. */
export class ToolError extends Error {
  constructor(
    message: string,
    readonly retryable = false,
  ) {
    super(message);
    this.name = "ToolError";
  }
}

const latLon = z.object({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) });
const placeSchema = latLon.extend({
  label: z.string().min(1).max(120),
  source: z.enum(["device", "tfl-place", "bikepoint", "saved"]),
  accuracy: z.number().nonnegative().optional(),
});
const networkSchema = z.custom<CompactNetwork>(
  (v) => !!v && typeof v === "object" && Array.isArray((v as CompactNetwork).stations) && typeof (v as CompactNetwork).fetchedAt === "string",
  "Expected a live network snapshot",
);
const scoredSchema = z.custom<ScoredStation>((v) => !!v && typeof v === "object" && "station" in (v as object) && "score" in (v as object));
const purposeSchema = z.enum(["pickup", "return"]);

function abortIfNeeded(signal: AbortSignal) {
  if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
}

// ── Live data ───────────────────────────────────────────────────────────────

export const fetchStations: Tool<{ fresh: boolean }, CompactNetwork> = {
  name: "live.fetch_stations",
  title: "Fetch live station availability",
  kind: "fetch",
  retries: 1,
  input: z.object({ fresh: z.boolean() }),
  async run({ fresh }, { env, signal }) {
    let network: CompactNetwork;
    try {
      network = await env.loadStations({ fresh, signal });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      throw new ToolError("Live availability couldn’t be loaded from TfL. Nothing has been estimated in its place.", true);
    }
    if (!Array.isArray(network.stations) || network.stations.length === 0) {
      throw new ToolError("TfL returned no stations, so there is nothing reliable to recommend.", true);
    }
    return network;
  },
  summarise: (n) => `${n.stations.length} stations from TfL, fetched ${formatLondonTime(n.fetchedAt)}`,
};

// ── Locations ───────────────────────────────────────────────────────────────

export const resolveLocation: Tool<
  { ref: z.infer<typeof placeRefSchema>; role: "origin" | "destination"; network: CompactNetwork },
  Place
> = {
  name: "location.resolve",
  title: "Resolve location",
  kind: "fetch",
  input: z.object({ ref: placeRefSchema, role: z.enum(["origin", "destination"]), network: networkSchema }),
  async run({ ref, network }, { env, signal }) {
    if (ref.kind === "device") {
      try {
        const p = await env.geolocate(signal);
        return { label: "Your location", lat: p.lat, lon: p.lon, accuracy: p.accuracy, source: "device" };
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") throw error;
        throw new ToolError(
          error instanceof ToolError ? error.message : "Your location isn’t available. Try naming a place instead, such as “near Waterloo”.",
        );
      }
    }
    // Saved commute places by name.
    const saved = env
      .commutes()
      .flatMap((c) => [c.from, c.to])
      .find((p) => p.label.toLowerCase() === ref.text.toLowerCase());
    if (saved) return { ...saved, source: "saved" };

    // 1. TfL place search (stations, stops). 2. Fallback: docking-station names.
    let places: Awaited<ReturnType<AgentEnv["searchPlaces"]>> = [];
    try {
      places = await env.searchPlaces(ref.text, signal);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      // Degrade to station names below.
    }
    if (places[0]) return { label: places[0].name, lat: places[0].lat, lon: places[0].lon, source: "tfl-place" };
    const station = searchStations(network.stations, ref.text, 1)[0];
    if (station) return { label: station.name, lat: station.lat, lon: station.lon, source: "bikepoint" };
    throw new ToolError(`I couldn’t find “${ref.text}” in London. Try a station, landmark or area name.`);
  },
  summarise: (p, { role }) =>
    `${role === "origin" ? "Origin" : "Destination"}: ${p.label}${
      p.source === "device" ? ` (device, ±${Math.round(p.accuracy ?? 0)} m)` : p.source === "tfl-place" ? " (TfL place search)" : p.source === "bikepoint" ? " (docking station name)" : " (saved)"
    }`,
};

export const searchStationsTool: Tool<{ query: string; network: CompactNetwork }, CompactStation[]> = {
  name: "stations.search",
  title: "Search stations",
  kind: "analyse",
  input: z.object({ query: z.string().trim().min(2).max(60), network: networkSchema }),
  async run({ query, network }) {
    const found = searchStations(network.stations, query, 5);
    if (found.length === 0) throw new ToolError(`No docking station matches “${query}”.`);
    return found;
  },
  summarise: (r, { query }) => `${r.length} station${r.length === 1 ? "" : "s"} match “${query}”; best: ${r[0].name}`,
};

// ── Ranking ─────────────────────────────────────────────────────────────────

type RankInput = {
  purpose: "pickup" | "return";
  origin: Place;
  network: CompactNetwork;
  ebike: boolean;
  plenty: boolean;
  exclude: string[];
};

const rankInput = z.object({
  purpose: purposeSchema,
  origin: placeSchema,
  network: networkSchema,
  ebike: z.boolean(),
  plenty: z.boolean(),
  exclude: z.array(z.string()).max(50),
});

function rank(input: RankInput, env: AgentEnv): RankResult {
  const prefs = env.preferences();
  return rankStations(input.network.stations, {
    purpose: input.purpose,
    origin: input.origin,
    ebike: input.ebike,
    minCount: input.plenty ? 4 : 1,
    targetCount: input.plenty ? 10 : 6,
    radiusM: prefs.radiusM,
    weights: prefs.weights,
    fetchedAt: input.network.fetchedAt,
    now: env.now(),
    exclude: input.exclude,
    limit: 5,
  });
}

export const findBikes: Tool<RankInput, RankResult> = {
  name: "stations.find_bikes",
  title: "Find and rank stations with bikes",
  kind: "analyse",
  input: rankInput,
  async run(input, { env }) {
    const result = rank({ ...input, purpose: "pickup" }, env);
    if (result.items.length === 0) {
      throw new ToolError(
        `No station within ${formatDistance(result.radiusM)} of ${input.origin.label} has ${input.ebike ? "an e-bike" : input.plenty ? "4 or more bikes" : "a bike"} right now.`,
      );
    }
    return result;
  },
  summarise: (r) => `${r.considered} candidate${r.considered === 1 ? "" : "s"} within ${formatDistance(r.radiusM)}; top: ${r.items[0].station.name} (${r.items[0].score})`,
};

export const findDocks: Tool<RankInput, RankResult> = {
  name: "stations.find_docks",
  title: "Find and rank stations with free docks",
  kind: "analyse",
  input: rankInput,
  async run(input, { env }) {
    const result = rank({ ...input, purpose: "return", ebike: false }, env);
    if (result.items.length === 0) {
      throw new ToolError(`No station within ${formatDistance(result.radiusM)} of ${input.origin.label} has a free dock right now.`);
    }
    return result;
  },
  summarise: (r) => `${r.considered} candidate${r.considered === 1 ? "" : "s"} within ${formatDistance(r.radiusM)}; top: ${r.items[0].station.name} (${r.items[0].score})`,
};

export const identifyBackups: Tool<{ primary: ScoredStation; network: CompactNetwork; purpose: "pickup" | "return" }, CompactStation[]> = {
  name: "recommend.backups",
  title: "Identify backup stations",
  kind: "analyse",
  input: z.object({ primary: scoredSchema, network: networkSchema, purpose: purposeSchema }),
  async run({ primary, network }) {
    const byId = new Map(network.stations.map((s) => [s.id, s]));
    return primary.backupIds.map((id) => byId.get(id)).filter((s): s is CompactStation => !!s);
  },
  summarise: (r, { primary }) =>
    r.length === 0 ? `No backup within ${BACKUP_RADIUS_M} m of ${primary.station.name}` : `${r.length} backup${r.length === 1 ? "" : "s"} within ${BACKUP_RADIUS_M} m of ${primary.station.name}`,
};

// ── Journeys ────────────────────────────────────────────────────────────────

export const generateJourney: Tool<{ origin: Place; destination: Place; pickup: ScoredStation; dropoff: ScoredStation }, JourneyLeg[]> = {
  name: "journey.generate",
  title: "Assemble journey (straight-line legs)",
  kind: "analyse",
  input: z.object({ origin: placeSchema, destination: placeSchema, pickup: scoredSchema, dropoff: scoredSchema }),
  async run({ origin, destination, pickup, dropoff }) {
    const p: Place = { label: pickup.station.name, lat: pickup.station.lat, lon: pickup.station.lon, source: "bikepoint" };
    const d: Place = { label: dropoff.station.name, lat: dropoff.station.lat, lon: dropoff.station.lon, source: "bikepoint" };
    if (pickup.station.id === dropoff.station.id) {
      throw new ToolError(`${origin.label} and ${destination.label} share the same nearest station, so there’s no bike journey to plan. It may be quicker to walk.`);
    }
    return [
      { mode: "walk", from: origin, to: p, distance: distanceMetres(origin, p) },
      { mode: "cycle", from: p, to: d, distance: distanceMetres(p, d) },
      { mode: "walk", from: d, to: destination, distance: distanceMetres(d, destination) },
    ];
  },
  summarise: (legs) => {
    const d = (m: number) => formatDistance(m).replace(/^Under/, "under");
    return `Walk ${d(legs[0].distance)} · cycle ${d(legs[1].distance)} · walk ${d(legs[2].distance)} (straight line, no routing)`;
  },
};

// ── History ─────────────────────────────────────────────────────────────────

export const historicalStats: Tool<{ view: "patterns" | "frequently_empty" }, HistorySummary> = {
  name: "history.stats",
  title: "Retrieve historical statistics (May 2022 sample)",
  kind: "fetch",
  retries: 1,
  input: z.object({ view: z.enum(["patterns", "frequently_empty"]) }),
  async run(_input, { env, signal }) {
    try {
      return await env.loadHistory(signal);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      throw new ToolError("The historical summary couldn’t be loaded.", true);
    }
  },
  summarise: (h) => `${h.totalObservations.toLocaleString("en-GB")} snapshots, ${h.uniqueStations} stations, ${h.coverage.label}`,
};

// ── Explanation ─────────────────────────────────────────────────────────────

export const explainRecommendation: Tool<{ index: number }, ScoredStation> = {
  name: "recommend.explain",
  title: "Explain recommendation",
  kind: "local",
  input: z.object({ index: z.number().int().min(0).max(4) }),
  async run({ index }, { memory, signal }) {
    abortIfNeeded(signal);
    const item = memory.last?.items[index];
    if (!item) throw new ToolError("There’s no recommendation to explain yet. Ask me to find a bike or a dock first.");
    return item;
  },
  summarise: (item) => `Score ${item.score} for ${item.station.name}, from 4 weighted components`,
};

export const TOOLS = {
  fetchStations,
  resolveLocation,
  searchStations: searchStationsTool,
  findBikes,
  findDocks,
  identifyBackups,
  generateJourney,
  historicalStats,
  explainRecommendation,
} as const;

export type ToolKey = keyof typeof TOOLS;
