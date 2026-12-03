/**
 * Compact, client-safe view of the historical exports, served by /api/history
 * (prerendered at build). Client code imports only the types; the builder pulls
 * in the full validated exports on the server.
 *
 * Everything here describes station *snapshots* from a short May 2022 sample.
 * It is not journey data, not demand, and not a forecast.
 */
import {
  coverageDays,
  coverageLabel,
  historicalMetadata,
  historicalNetwork,
  hourlyPatterns,
  stationHistory,
  weekdayPatterns,
  type HistoricalNetworkSummary,
  type HourlyPoint,
  type WeekdayPoint,
} from "./data";

export interface FrequentlyEmptyStation {
  id: string;
  /** % of this station's snapshots with zero bikes. */
  emptyRatePercent: number;
  avgBikes: number;
  sampleCount: number;
}

export interface HistorySummary {
  coverage: { label: string; days: number; start: string; end: string };
  source: string;
  totalObservations: number;
  uniqueStations: number;
  network: HistoricalNetworkSummary;
  hourly: HourlyPoint[];
  weekdays: WeekdayPoint[];
  /** Stations with the highest share of empty snapshots (adequately sampled only). */
  frequentlyEmpty: FrequentlyEmptyStation[];
  /** Minimum snapshots a station needed to be ranked above. */
  minSamplesForRanking: number;
  /** Per-station [emptyRatePercent, avgBikes, sampleCount]. */
  stations: Record<string, [number, number, number]>;
}

const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

export function buildHistorySummary(): HistorySummary {
  const samples = [...stationHistory.values()].map((s) => s.sampleCount).sort((a, b) => a - b);
  const median = samples[Math.floor(samples.length / 2)] ?? 0;
  // Rank only stations observed at least half as often as the typical station,
  // so a handful of snapshots can't top the list by chance.
  const minSamples = Math.ceil(median / 2);
  const frequentlyEmpty = [...stationHistory.entries()]
    .filter(([, s]) => s.sampleCount >= minSamples)
    .sort((a, b) => b[1].emptyRatePercent - a[1].emptyRatePercent || b[1].sampleCount - a[1].sampleCount)
    .slice(0, 12)
    .map(([id, s]) => ({ id, emptyRatePercent: round(s.emptyRatePercent), avgBikes: round(s.avgBikes), sampleCount: s.sampleCount }));

  return {
    coverage: {
      label: coverageLabel(),
      days: coverageDays(),
      start: historicalMetadata.rangeStart,
      end: historicalMetadata.rangeEnd,
    },
    source: historicalMetadata.sourceAttribution,
    totalObservations: historicalMetadata.totalObservations,
    uniqueStations: historicalMetadata.uniqueStations,
    network: historicalNetwork,
    hourly: hourlyPatterns,
    weekdays: weekdayPatterns,
    frequentlyEmpty,
    minSamplesForRanking: minSamples,
    stations: Object.fromEntries(
      [...stationHistory.entries()].map(([id, s]) => [id, [round(s.emptyRatePercent), round(s.avgBikes), s.sampleCount]]),
    ),
  };
}
