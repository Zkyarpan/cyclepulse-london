/** Raw shape of one entry in GET https://api.tfl.gov.uk/BikePoint (fields we rely on). */
export interface TflAdditionalProperty {
  key: string;
  value: string;
  modified?: string;
}

export interface TflBikePoint {
  id: string;
  commonName: string;
  lat: number;
  lon: number;
  additionalProperties: TflAdditionalProperty[];
}

/** A validated, normalised docking station with live availability. */
export interface Station {
  /** TfL place id, e.g. "BikePoints_1". Matches keys in the historical export. */
  id: string;
  terminalName: string | null;
  /** Street-level name, e.g. "River Street". */
  name: string;
  /** Area suffix from TfL's commonName, e.g. "Clerkenwell" (may be empty). */
  area: string;
  /** Original TfL commonName. */
  commonName: string;
  lat: number;
  lon: number;
  /** Total bikes docked (standard + e-bikes). TfL `NbBikes`. */
  bikes: number;
  /** TfL `NbStandardBikes`, or null when not supplied. */
  standardBikes: number | null;
  /** TfL `NbEBikes`, or null when not supplied. */
  eBikes: number | null;
  /** Free docks available to return a bike. TfL `NbEmptyDocks`. */
  emptyDocks: number;
  /** Total docks installed. TfL `NbDocks`. */
  totalDocks: number;
  /**
   * Docks that are neither holding a bike nor free (typically out of service):
   * max(0, totalDocks − bikes − emptyDocks). Derived, not reported by TfL.
   */
  unavailableDocks: number;
  installed: boolean;
  locked: boolean;
  temporary: boolean;
  /** Most recent `modified` timestamp on the availability fields (ISO 8601), if any. */
  reportedAt: string | null;
}

export interface LiveNetwork {
  stations: Station[];
  /** When this server fetched the data from TfL (ISO 8601). */
  fetchedAt: string;
  /** Latest station `modified` timestamp in the feed (ISO 8601). */
  latestReportAt: string | null;
  /** Entries dropped because they failed validation. */
  rejectedCount: number;
}

export type LiveNetworkResult =
  | { ok: true; data: LiveNetwork }
  | { ok: false; error: "timeout" | "upstream" | "invalid" | "network"; message: string };

export interface NetworkStats {
  stationCount: number;
  /** Installed, unlocked stations — the ones a rider can actually use. */
  operationalStations: number;
  bikes: number;
  eBikes: number | null;
  standardBikes: number | null;
  emptyDocks: number;
  totalDocks: number;
  unavailableDocks: number;
  /** Operational stations with no bikes. */
  stationsWithoutBikes: number;
  /** Operational stations with no free docks. */
  stationsWithoutDocks: number;
}
