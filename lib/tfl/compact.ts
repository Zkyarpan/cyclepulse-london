import type { LiveNetwork, Station } from "./types";

/**
 * Compact client payload: the fields the map, search and previews need, without
 * TfL's verbose property arrays. Roughly 100 KB for ~800 stations before gzip (about 20 KB gzipped).
 */
export interface CompactStation {
  id: string;
  name: string;
  area: string;
  lat: number;
  lon: number;
  bikes: number;
  eBikes: number | null;
  emptyDocks: number;
  totalDocks: number;
  /** False when TfL marks the station locked or not installed. */
  operational: boolean;
  /** When TfL last updated this station's counts (ISO 8601), if reported. */
  reportedAt: string | null;
}

export interface CompactNetwork {
  fetchedAt: string;
  latestReportAt: string | null;
  /** TfL entries dropped by validation (missing ids, coordinates or counts). */
  rejectedCount: number;
  stations: CompactStation[];
}

export function toCompactStation(s: Station): CompactStation {
  return {
    id: s.id,
    name: s.name,
    area: s.area,
    lat: Math.round(s.lat * 1e6) / 1e6,
    lon: Math.round(s.lon * 1e6) / 1e6,
    bikes: s.bikes,
    eBikes: s.eBikes,
    emptyDocks: s.emptyDocks,
    totalDocks: s.totalDocks,
    operational: s.installed && !s.locked,
    reportedAt: s.reportedAt,
  };
}

export function toCompactNetwork(n: LiveNetwork): CompactNetwork {
  return { fetchedAt: n.fetchedAt, latestReportAt: n.latestReportAt, rejectedCount: n.rejectedCount, stations: n.stations.map(toCompactStation) };
}
