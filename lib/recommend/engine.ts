/**
 * Journey Confidence Engine: transparent, configurable station scoring.
 *
 * Each candidate gets four normalised components in [0, 1], combined as a
 * weighted mean into a 0–100 "match score". It is a heuristic ranking aid, not
 * a probability that a bike or dock will be there: nothing here forecasts.
 * Every component is returned with a plain-English reason. See
 * RECOMMENDATION_ENGINE.md.
 */
import { distanceMetres, formatDistance, type LatLon } from "@/lib/explore/distance";
import { FRESHNESS_THRESHOLDS, freshnessOf, type Freshness } from "@/lib/format";
import type { CompactStation } from "@/lib/tfl/compact";

export type Purpose = "pickup" | "return";

export interface ScoreWeights {
  availability: number;
  proximity: number;
  backups: number;
  freshness: number;
}

export const DEFAULT_WEIGHTS: ScoreWeights = { availability: 0.4, proximity: 0.35, backups: 0.15, freshness: 0.1 };

export interface RankOptions {
  purpose: Purpose;
  origin: LatLon;
  /** Count e-bikes only (pickup). */
  ebike?: boolean;
  /** Minimum relevant count for a station to be a candidate (default 1). */
  minCount?: number;
  /** Search radius in metres; widened once if too few candidates are found. */
  radiusM?: number;
  /** Count at which availability scores 1 (default 6). */
  targetCount?: number;
  weights?: ScoreWeights;
  /** When the data was fetched from TfL (ISO) and the current time (ms), for the freshness component. */
  fetchedAt: string;
  now: number;
  /** Station ids to leave out (e.g. the current recommendation, when asking for alternatives). */
  exclude?: string[];
  limit?: number;
}

export interface ScoreComponent {
  key: keyof ScoreWeights;
  label: string;
  /** Normalised 0–1. */
  value: number;
  weight: number;
  reason: string;
}

export interface ScoredStation {
  station: CompactStation;
  /** The count that matters for this purpose: bikes, e-bikes or free docks. */
  count: number;
  /** Straight-line metres from the origin. */
  distance: number;
  /** 0–100, rounded. Heuristic, not a probability. */
  score: number;
  components: ScoreComponent[];
  /** Nearby stations that could stand in if this one changes. */
  backupIds: string[];
}

export interface RankResult {
  items: ScoredStation[];
  /** Radius actually searched (may be wider than requested). */
  radiusM: number;
  /** Candidates considered before the limit. */
  considered: number;
  freshness: Freshness;
}

export const BACKUP_RADIUS_M = 300;
const BACKUP_MIN_COUNT = 2;
const BACKUP_TARGET = 3;

export function countFor(s: CompactStation, purpose: Purpose, ebike = false): number | null {
  if (purpose === "return") return s.emptyDocks;
  return ebike ? s.eBikes : s.bikes;
}

function noun(purpose: Purpose, ebike: boolean, n: number) {
  const base = purpose === "return" ? "free dock" : ebike ? "e-bike" : "bike";
  return `${n} ${base}${n === 1 ? "" : "s"}`;
}

function normaliseWeights(w: ScoreWeights): ScoreWeights {
  const entries = Object.entries(w) as [keyof ScoreWeights, number][];
  for (const [k, v] of entries) if (!Number.isFinite(v) || v < 0) throw new RangeError(`Weight "${k}" must be a non-negative number`);
  const total = entries.reduce((sum, [, v]) => sum + v, 0);
  if (total <= 0) throw new RangeError("At least one weight must be positive");
  return Object.fromEntries(entries.map(([k, v]) => [k, v / total])) as unknown as ScoreWeights;
}

const FRESHNESS_SCORE: Record<Freshness, number> = { live: 1, delayed: 0.5, stale: 0 };

/** Rank operational stations around `origin` for picking up or returning a bike. */
export function rankStations(stations: CompactStation[], opts: RankOptions): RankResult {
  const weights = normaliseWeights(opts.weights ?? DEFAULT_WEIGHTS);
  const ebike = opts.purpose === "pickup" && !!opts.ebike;
  const minCount = Math.max(1, opts.minCount ?? 1);
  const target = Math.max(1, opts.targetCount ?? 6);
  const exclude = new Set(opts.exclude ?? []);
  const ageMs = Math.max(0, opts.now - Date.parse(opts.fetchedAt));
  const freshness = freshnessOf(ageMs);

  const usable = stations
    .filter((s) => s.operational)
    .map((s) => ({ s, count: countFor(s, opts.purpose, ebike), distance: distanceMetres(opts.origin, s) }))
    .filter((c): c is { s: CompactStation; count: number; distance: number } => c.count !== null && c.count >= minCount);

  let radius = opts.radiusM ?? 800;
  let candidates = usable.filter((c) => c.distance <= radius && !exclude.has(c.s.id));
  // Widen once (to 2 km at most) so a sparse area still gets options.
  if (candidates.length < 3) {
    radius = Math.max(radius, 2_000);
    candidates = usable.filter((c) => c.distance <= radius && !exclude.has(c.s.id));
  }

  const items = candidates.map(({ s, count, distance }): ScoredStation => {
    const backups = usable.filter(
      (o) => o.s.id !== s.id && o.count >= BACKUP_MIN_COUNT && distanceMetres(s, o.s) <= BACKUP_RADIUS_M,
    );
    const availability = Math.min(1, count / target);
    const proximity = Math.max(0, 1 - distance / radius);
    const backupScore = Math.min(1, backups.length / BACKUP_TARGET);
    const fresh = FRESHNESS_SCORE[freshness];
    const components: ScoreComponent[] = [
      {
        key: "availability",
        label: "Availability",
        value: availability,
        weight: weights.availability,
        reason: `${noun(opts.purpose, ebike, count)} now${count < target ? ` (scores in full at ${target}+)` : ""}`,
      },
      {
        key: "proximity",
        label: "Proximity",
        value: proximity,
        weight: weights.proximity,
        reason: `${formatDistance(distance)} away in a straight line`,
      },
      {
        key: "backups",
        label: "Backups nearby",
        value: backupScore,
        weight: weights.backups,
        reason:
          backups.length === 0
            ? `No other station with ${BACKUP_MIN_COUNT}+ within ${BACKUP_RADIUS_M} m`
            : `${backups.length} other station${backups.length === 1 ? "" : "s"} with ${BACKUP_MIN_COUNT}+ within ${BACKUP_RADIUS_M} m`,
      },
      {
        key: "freshness",
        label: "Data freshness",
        value: fresh,
        weight: weights.freshness,
        reason:
          freshness === "live"
            ? "Live TfL data"
            : freshness === "delayed"
              ? `TfL data is over ${FRESHNESS_THRESHOLDS.delayedAfterMs / 60_000} minutes old`
              : `TfL data is over ${FRESHNESS_THRESHOLDS.staleAfterMs / 60_000} minutes old`,
      },
    ];
    const raw = components.reduce((sum, c) => sum + c.value * c.weight, 0);
    return {
      station: s,
      count,
      distance,
      score: Math.round(raw * 100),
      components,
      backupIds: backups.sort((a, b) => distanceMetres(s, a.s) - distanceMetres(s, b.s)).map((b) => b.s.id),
    };
  });

  items.sort((a, b) => b.score - a.score || a.distance - b.distance);
  return { items: items.slice(0, opts.limit ?? 5), radiusM: radius, considered: items.length, freshness };
}

/** One-line summary of why a station ranks where it does: its two strongest weighted components. */
export function headlineReason(item: ScoredStation): string {
  const top = [...item.components].sort((a, b) => b.value * b.weight - a.value * a.weight).slice(0, 2);
  return top.map((c) => c.reason).join(" · ");
}
