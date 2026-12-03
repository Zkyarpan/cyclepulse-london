/**
 * Typed, validated access to the PySpark historical exports in data/historical.
 *
 * These are aggregated *station snapshots* (periodic availability readings),
 * not journeys and not demand. The sample covers a few days in May 2022 only;
 * every consumer must say so. See DATA_PIPELINE.md for the methodology.
 *
 * Validation runs once at module load. A malformed export fails the build
 * loudly instead of rendering plausible-looking wrong numbers.
 */
import hourlyRaw from "@/data/historical/hourly-patterns.json";
import metadataRaw from "@/data/historical/metadata.json";
import networkRaw from "@/data/historical/network-summary.json";
import stationRaw from "@/data/historical/station-summary.json";
import weekdayRaw from "@/data/historical/weekday-patterns.json";

export interface HistoricalMetadata {
  sourceAttribution: string;
  datasetRevision: string;
  generatedAt: string;
  schemaVersion: string;
  totalObservations: number;
  uniqueStations: number;
  /** Observation window, as exported (local time strings, "YYYY-MM-DD HH:MM:SS"). */
  rangeStart: string;
  rangeEnd: string;
}

export interface HistoricalNetworkSummary {
  avgBikes: number;
  avgEmptyDocks: number;
  avgActiveCapacity: number;
  /** % of snapshots where a station had zero bikes. */
  emptyRatePercent: number;
  /** % of snapshots where a station had zero free docks. */
  fullRatePercent: number;
}

export interface PatternPoint {
  avgBikes: number;
  avgEmptyDocks: number;
  /** Mean of bikes / (bikes + empty docks) across snapshots. */
  avgRatio: number;
  sampleCount: number;
}

export type HourlyPoint = { hour: number } & ({ covered: true } & PatternPoint | { covered: false });

export type WeekdayCoverage = "full" | "partial" | "missing";
export type WeekdayPoint = { day: Weekday; coverage: WeekdayCoverage } & ({ covered: true } & PatternPoint | { covered: false });

export interface StationHistory {
  avgBikes: number;
  avgEmptyDocks: number;
  avgCapacity: number;
  avgRatio: number;
  emptyRatePercent: number;
  sampleCount: number;
}

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

// ── validation helpers ───────────────────────────────────────────────────────

function fail(file: string, detail: string): never {
  throw new Error(`[historical] ${file}: ${detail}`);
}

function num(file: string, obj: Record<string, unknown>, key: string, opts: { min?: number; max?: number; int?: boolean } = {}): number {
  const v = obj[key];
  if (typeof v !== "number" || !Number.isFinite(v)) fail(file, `"${key}" must be a finite number`);
  if (opts.int && !Number.isInteger(v)) fail(file, `"${key}" must be an integer`);
  if (opts.min !== undefined && v < opts.min) fail(file, `"${key}" below ${opts.min}`);
  if (opts.max !== undefined && v > opts.max) fail(file, `"${key}" above ${opts.max}`);
  return v;
}

function str(file: string, obj: Record<string, unknown>, key: string): string {
  const v = obj[key];
  if (typeof v !== "string" || v.length === 0) fail(file, `"${key}" must be a non-empty string`);
  return v;
}

function rec(file: string, v: unknown): Record<string, unknown> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) fail(file, "expected an object");
  return v as Record<string, unknown>;
}

function pattern(file: string, raw: unknown): PatternPoint {
  const o = rec(file, raw);
  return {
    avgBikes: num(file, o, "avg_bikes", { min: 0 }),
    avgEmptyDocks: num(file, o, "avg_empty_docks", { min: 0 }),
    avgRatio: num(file, o, "avg_ratio", { min: 0, max: 1 }),
    sampleCount: num(file, o, "sample_count", { min: 0, int: true }),
  };
}

// ── parsed exports ───────────────────────────────────────────────────────────

function parseMetadata(): HistoricalMetadata {
  const f = "metadata.json";
  const o = rec(f, metadataRaw);
  const range = rec(f, o.date_range);
  return {
    sourceAttribution: str(f, o, "source_attribution"),
    datasetRevision: str(f, o, "dataset_revision"),
    generatedAt: str(f, o, "generation_timestamp"),
    schemaVersion: str(f, o, "schema_version"),
    totalObservations: num(f, o, "total_observations_analyzed", { min: 1, int: true }),
    uniqueStations: num(f, o, "unique_stations_tracked", { min: 1, int: true }),
    rangeStart: str(f, range, "start"),
    rangeEnd: str(f, range, "end"),
  };
}

function parseNetwork(): HistoricalNetworkSummary {
  const f = "network-summary.json";
  const o = rec(f, networkRaw);
  return {
    avgBikes: num(f, o, "avg_bikes_available", { min: 0 }),
    avgEmptyDocks: num(f, o, "avg_empty_docks", { min: 0 }),
    avgActiveCapacity: num(f, o, "avg_active_capacity", { min: 0 }),
    emptyRatePercent: num(f, o, "global_empty_rate_percent", { min: 0, max: 100 }),
    fullRatePercent: num(f, o, "global_full_rate_percent", { min: 0, max: 100 }),
  };
}

function parseHourly(): HourlyPoint[] {
  const f = "hourly-patterns.json";
  const o = rec(f, hourlyRaw);
  for (const k of Object.keys(o)) {
    const h = Number(k);
    if (!Number.isInteger(h) || h < 0 || h > 23) fail(f, `unexpected hour key "${k}"`);
  }
  return Array.from({ length: 24 }, (_, hour) =>
    o[String(hour)] === undefined ? { hour, covered: false as const } : { hour, covered: true as const, ...pattern(f, o[String(hour)]) },
  );
}

function parseWeekdays(): WeekdayPoint[] {
  const f = "weekday-patterns.json";
  const o = rec(f, weekdayRaw);
  for (const k of Object.keys(o)) if (!(WEEKDAYS as readonly string[]).includes(k)) fail(f, `unexpected weekday "${k}"`);
  const present = WEEKDAYS.filter((d) => o[d] !== undefined).map((d) => pattern(f, o[d]).sampleCount);
  const typical = present.length ? Math.max(...present) : 0;
  return WEEKDAYS.map((day) => {
    if (o[day] === undefined) return { day, coverage: "missing" as const, covered: false as const };
    const p = pattern(f, o[day]);
    // A day with under half the samples of the best-covered day is a partial day
    // (e.g. the export window ends shortly after midnight).
    const coverage: WeekdayCoverage = p.sampleCount < typical * 0.5 ? "partial" : "full";
    return { day, coverage, covered: true as const, ...p };
  });
}

function parseStations(): Map<string, StationHistory> {
  const f = "station-summary.json";
  const o = rec(f, stationRaw);
  const out = new Map<string, StationHistory>();
  for (const [id, raw] of Object.entries(o)) {
    if (!/^BikePoints_\d+$/.test(id)) fail(f, `unexpected station id "${id}"`);
    const s = rec(f, raw);
    out.set(id, {
      avgBikes: num(f, s, "avg_bikes", { min: 0 }),
      avgEmptyDocks: num(f, s, "avg_empty_docks", { min: 0 }),
      avgCapacity: num(f, s, "avg_capacity", { min: 0 }),
      avgRatio: num(f, s, "avg_ratio", { min: 0, max: 1 }),
      emptyRatePercent: num(f, s, "empty_rate_percent", { min: 0, max: 100 }),
      sampleCount: num(f, s, "sample_count", { min: 1, int: true }),
    });
  }
  return out;
}

export const historicalMetadata = parseMetadata();
export const historicalNetwork = parseNetwork();
export const hourlyPatterns = parseHourly();
export const weekdayPatterns = parseWeekdays();
export const stationHistory = parseStations();

if (stationHistory.size !== historicalMetadata.uniqueStations) {
  fail("station-summary.json", `has ${stationHistory.size} stations but metadata declares ${historicalMetadata.uniqueStations}`);
}

/**
 * The export's timestamps are naive ("YYYY-MM-DD HH:MM:SS"); metadata.json does
 * not record a timezone, so we never convert them. Dates are read as written.
 */
export function parseExportDate(value: string): { year: number; month: number; day: number; time: string } {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}:\d{2}):\d{2}$/.exec(value);
  if (!m) throw new Error(`Unrecognised export timestamp "${value}"`);
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]), time: m[4] };
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Human label for the coverage window, e.g. "1–4 May 2022". */
export function coverageLabel(meta: HistoricalMetadata = historicalMetadata): string {
  const s = parseExportDate(meta.rangeStart);
  const e = parseExportDate(meta.rangeEnd);
  if (s.year === e.year && s.month === e.month) {
    return s.day === e.day ? `${s.day} ${MONTHS[s.month - 1]} ${s.year}` : `${s.day}–${e.day} ${MONTHS[e.month - 1]} ${e.year}`;
  }
  return `${s.day} ${MONTHS[s.month - 1].slice(0, 3)} ${s.year} – ${e.day} ${MONTHS[e.month - 1].slice(0, 3)} ${e.year}`;
}

/** Number of calendar dates the window touches (inclusive). */
export function coverageDays(meta: HistoricalMetadata = historicalMetadata): number {
  const s = parseExportDate(meta.rangeStart);
  const e = parseExportDate(meta.rangeEnd);
  return Math.round((Date.UTC(e.year, e.month - 1, e.day) - Date.UTC(s.year, s.month - 1, s.day)) / 86_400_000) + 1;
}
