import type { LiveNetwork, NetworkStats, Station, TflBikePoint } from "./types";

const AVAILABILITY_KEYS = ["NbBikes", "NbEmptyDocks", "NbDocks", "NbStandardBikes", "NbEBikes"];

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

function isBikePoint(v: unknown): v is TflBikePoint {
  return (
    isRecord(v) &&
    typeof v.id === "string" &&
    typeof v.commonName === "string" &&
    typeof v.lat === "number" &&
    typeof v.lon === "number" &&
    Array.isArray(v.additionalProperties)
  );
}

/** Parse a non-negative integer property; null when absent or not a clean integer. */
function intProp(value: string | undefined): number | null {
  if (value === undefined || value.trim() === "") return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

function boolProp(value: string | undefined, fallback: boolean): boolean {
  if (value === "true") return true;
  if (value === "false") return false;
  return fallback;
}

/** "River Street , Clerkenwell" → { name: "River Street", area: "Clerkenwell" } */
export function splitCommonName(commonName: string): { name: string; area: string } {
  const i = commonName.lastIndexOf(",");
  if (i === -1) return { name: commonName.trim(), area: "" };
  return { name: commonName.slice(0, i).trim(), area: commonName.slice(i + 1).trim() };
}

/** Validate and normalise one BikePoint. Returns null if it can't be trusted. */
export function parseBikePoint(raw: unknown): Station | null {
  if (!isBikePoint(raw)) return null;
  if (!Number.isFinite(raw.lat) || !Number.isFinite(raw.lon)) return null;
  // Rough sanity box around Greater London; rejects 0,0 and swapped coordinates.
  if (raw.lat < 51.2 || raw.lat > 51.8 || raw.lon < -0.6 || raw.lon > 0.4) return null;

  const props = new Map<string, { value: string; modified?: string }>();
  for (const p of raw.additionalProperties) {
    if (isRecord(p) && typeof p.key === "string" && typeof p.value === "string") {
      props.set(p.key, { value: p.value, modified: typeof p.modified === "string" ? p.modified : undefined });
    }
  }

  const bikes = intProp(props.get("NbBikes")?.value);
  const emptyDocks = intProp(props.get("NbEmptyDocks")?.value);
  const totalDocks = intProp(props.get("NbDocks")?.value);
  if (bikes === null || emptyDocks === null || totalDocks === null) return null;

  let reportedAt: string | null = null;
  for (const key of AVAILABILITY_KEYS) {
    const m = props.get(key)?.modified;
    if (m && !Number.isNaN(Date.parse(m)) && (reportedAt === null || Date.parse(m) > Date.parse(reportedAt))) {
      reportedAt = new Date(Date.parse(m)).toISOString();
    }
  }

  const { name, area } = splitCommonName(raw.commonName);

  return {
    id: raw.id,
    terminalName: props.get("TerminalName")?.value || null,
    name,
    area,
    commonName: raw.commonName,
    lat: raw.lat,
    lon: raw.lon,
    bikes,
    standardBikes: intProp(props.get("NbStandardBikes")?.value),
    eBikes: intProp(props.get("NbEBikes")?.value),
    emptyDocks,
    totalDocks,
    unavailableDocks: Math.max(0, totalDocks - bikes - emptyDocks),
    installed: boolProp(props.get("Installed")?.value, true),
    locked: boolProp(props.get("Locked")?.value, false),
    temporary: boolProp(props.get("Temporary")?.value, false),
    reportedAt,
  };
}

/** Validate a full BikePoint response. Throws if the payload isn't an array. */
export function parseBikePointResponse(payload: unknown, fetchedAt: Date): LiveNetwork {
  if (!Array.isArray(payload)) throw new TypeError("BikePoint response is not an array");
  const stations: Station[] = [];
  let rejectedCount = 0;
  const seen = new Set<string>();
  for (const raw of payload) {
    const s = parseBikePoint(raw);
    if (!s || seen.has(s.id)) {
      rejectedCount++;
      continue;
    }
    seen.add(s.id);
    stations.push(s);
  }
  let latestReportAt: string | null = null;
  for (const s of stations) {
    if (s.reportedAt && (latestReportAt === null || s.reportedAt > latestReportAt)) latestReportAt = s.reportedAt;
  }
  return { stations, fetchedAt: fetchedAt.toISOString(), latestReportAt, rejectedCount };
}

export function isOperational(s: Station): boolean {
  return s.installed && !s.locked;
}

export function computeNetworkStats(stations: Station[]): NetworkStats {
  let bikes = 0, emptyDocks = 0, totalDocks = 0, unavailableDocks = 0;
  let eBikes = 0, standardBikes = 0, eBikesKnown = true, standardKnown = true;
  let operational = 0, withoutBikes = 0, withoutDocks = 0;
  for (const s of stations) {
    if (!isOperational(s)) continue;
    operational++;
    bikes += s.bikes;
    emptyDocks += s.emptyDocks;
    totalDocks += s.totalDocks;
    unavailableDocks += s.unavailableDocks;
    if (s.eBikes === null) eBikesKnown = false;
    else eBikes += s.eBikes;
    if (s.standardBikes === null) standardKnown = false;
    else standardBikes += s.standardBikes;
    if (s.bikes === 0) withoutBikes++;
    if (s.emptyDocks === 0) withoutDocks++;
  }
  return {
    stationCount: stations.length,
    operationalStations: operational,
    bikes,
    eBikes: eBikesKnown ? eBikes : null,
    standardBikes: standardKnown ? standardBikes : null,
    emptyDocks,
    totalDocks,
    unavailableDocks,
    stationsWithoutBikes: withoutBikes,
    stationsWithoutDocks: withoutDocks,
  };
}
