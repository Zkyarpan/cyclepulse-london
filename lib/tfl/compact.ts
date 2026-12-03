import type { LiveNetwork, Station } from "./types";

/**
 * Compact client payload: the fields the map, search and previews need, without
 * TfL's verbose property arrays. Roughly 80 KB for ~800 stations before gzip.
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
}

export interface CompactNetwork {
  fetchedAt: string;
  latestReportAt: string | null;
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
  };
}

export function toCompactNetwork(n: LiveNetwork): CompactNetwork {
  return { fetchedAt: n.fetchedAt, latestReportAt: n.latestReportAt, stations: n.stations.map(toCompactStation) };
}
