import type { LatLon } from "@/lib/explore/distance";
import type { HistorySummary } from "@/lib/historical/summary";
import type { Purpose, RankResult, ScoredStation, ScoreWeights } from "@/lib/recommend/engine";
import type { CompactNetwork, CompactStation } from "@/lib/tfl/compact";
import type { PlaceMatch } from "@/lib/tfl/places-parse";

import type { Intent } from "./intent";

/** Lifecycle of one agent run. "stale" is derived later, when a completed run's data ages. */
export type RunStatus = "idle" | "planning" | "fetching" | "analysing" | "completed" | "failed" | "cancelled" | "stale";
export type StepStatus = "running" | "done" | "failed" | "cancelled";

export interface Place extends LatLon {
  label: string;
  /** Where the coordinates came from. Device locations are never sent to our server. */
  source: "device" | "tfl-place" | "bikepoint" | "saved";
  /** Metres, for device locations. */
  accuracy?: number;
}

export interface StepRecord {
  id: string;
  tool: string;
  title: string;
  status: StepStatus;
  startedAt: number;
  endedAt?: number;
  attempts: number;
  /** One-line, factual result ("795 stations from TfL, fetched 05:01"). */
  summary?: string;
  error?: string;
}

export interface Suggestion {
  label: string;
  prompt: string;
}

export interface JourneyLeg {
  mode: "walk" | "cycle";
  from: Place;
  to: Place;
  /** Straight-line metres. No routing service is connected, so no durations. */
  distance: number;
}

export type ResponseBlock =
  | { type: "text"; text: string }
  | {
      type: "recommendations";
      purpose: Purpose;
      ebike: boolean;
      origin: Place;
      result: RankResult;
      fetchedAt: string;
    }
  | {
      type: "journey";
      origin: Place;
      destination: Place;
      pickup: ScoredStation;
      dropoff: ScoredStation;
      pickupAlternatives: ScoredStation[];
      dropoffAlternatives: ScoredStation[];
      legs: JourneyLeg[];
      fetchedAt: string;
    }
  | { type: "station"; station: CompactStation; fetchedAt: string; history: StationHistoryLite | null }
  | { type: "explanation"; purpose: Purpose; item: ScoredStation; weights: ScoreWeights; fetchedAt: string }
  | { type: "history"; view: "patterns" | "frequently_empty"; data: HistorySummary; live: Record<string, CompactStation | null> | null }
  | { type: "suggestions"; items: Suggestion[] }
  | { type: "clarify"; message: string; options: Suggestion[] }
  | { type: "error"; message: string; retryable: boolean };

export interface StationHistoryLite {
  emptyRatePercent: number;
  avgBikes: number;
  sampleCount: number;
}

export interface Run {
  id: string;
  request: string;
  intent: Intent;
  status: Exclude<RunStatus, "idle" | "stale">;
  steps: StepRecord[];
  blocks: ResponseBlock[];
  startedAt: number;
  endedAt?: number;
  /** TfL fetch time of the data the answer used, if any. */
  fetchedAt?: string;
  error?: string;
}

/** What the agent remembers between requests in a session (for "why?" and "alternatives"). */
export interface AgentMemory {
  last?: {
    purpose: Purpose;
    ebike: boolean;
    origin: Place;
    items: ScoredStation[];
    fetchedAt: string;
    /** For journeys, the destination side too. */
    destination?: { place: Place; items: ScoredStation[] };
  };
}

export interface Preferences {
  /** Prefer e-bikes when looking for a bike. */
  ebike: boolean;
  /** Initial search radius in metres. */
  radiusM: number;
  weights: ScoreWeights;
}

export interface Commute {
  id: string;
  name: string;
  from: Place;
  to: Place;
}

/** Everything a tool may touch outside itself. Injected, so tests run without a network or browser. */
export interface AgentEnv {
  loadStations(opts: { fresh: boolean; signal: AbortSignal }): Promise<CompactNetwork>;
  geolocate(signal: AbortSignal): Promise<{ lat: number; lon: number; accuracy: number }>;
  searchPlaces(query: string, signal: AbortSignal): Promise<PlaceMatch[]>;
  loadHistory(signal: AbortSignal): Promise<HistorySummary>;
  commutes(): Commute[];
  preferences(): Preferences;
  now(): number;
}
