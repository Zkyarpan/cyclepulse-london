import { DEFAULT_FILTERS, MIN_COUNT_OPTIONS, type ExploreFilters, type MinCount } from "./filters";

/**
 * Explore URL contract (also used by the command palette):
 *   ?station=BikePoints_1   select a station
 *   ?mode=bikes|docks       what to look for
 *   ?ebikes=1               count e-bikes only (bikes mode)
 *   ?min=1|4                minimum available
 *   ?locate=1               ask for the user's location (one-off; removed after use)
 */
export interface ExploreUrlState {
  station: string | null;
  filters: ExploreFilters;
  locate: boolean;
}

interface ParamReader {
  get(name: string): string | null;
}

/** TfL ids look like "BikePoints_123"; reject anything that isn't a plain token. */
const STATION_ID = /^[A-Za-z0-9_-]{1,64}$/;

export function parseExploreParams(params: ParamReader): ExploreUrlState {
  const station = params.get("station");
  const mode = params.get("mode");
  const min = Number(params.get("min"));
  return {
    station: station && STATION_ID.test(station) ? station : null,
    filters: {
      mode: mode === "docks" ? "docks" : "bikes",
      ebikesOnly: params.get("ebikes") === "1",
      min: (MIN_COUNT_OPTIONS as readonly number[]).includes(min) ? (min as MinCount) : DEFAULT_FILTERS.min,
    },
    locate: params.get("locate") === "1",
  };
}

/** Query string for a state, defaults omitted. Returns "" or "?…". Never includes `locate`. */
export function exploreQuery(state: { station: string | null; filters: ExploreFilters }): string {
  const p = new URLSearchParams();
  if (state.station) p.set("station", state.station);
  if (state.filters.mode !== DEFAULT_FILTERS.mode) p.set("mode", state.filters.mode);
  if (state.filters.ebikesOnly && state.filters.mode === "bikes") p.set("ebikes", "1");
  if (state.filters.min !== DEFAULT_FILTERS.min) p.set("min", String(state.filters.min));
  const s = p.toString();
  return s ? `?${s}` : "";
}
