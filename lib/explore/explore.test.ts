import { describe, expect, it } from "vitest";

import type { CompactStation } from "@/lib/tfl/compact";

import { distanceMetres, formatDistance } from "./distance";
import { DEFAULT_FILTERS, markerLevel, matchesFilters, rankStations, relevantCount, type ExploreFilters } from "./filters";
import { toStationFeatures } from "./map-features";
import { exploreQuery, parseExploreParams } from "./params";

function station(over: Partial<CompactStation> = {}): CompactStation {
  return {
    id: "BikePoints_1",
    name: "River Street",
    area: "Clerkenwell",
    lat: 51.529163,
    lon: -0.10997,
    bikes: 5,
    eBikes: 1,
    emptyDocks: 10,
    totalDocks: 19,
    operational: true,
    reportedAt: null,
    ...over,
  };
}

const f = (over: Partial<ExploreFilters> = {}): ExploreFilters => ({ ...DEFAULT_FILTERS, ...over });

describe("straight-line distance", () => {
  it("is zero for the same point", () => {
    expect(distanceMetres({ lat: 51.5, lon: -0.1 }, { lat: 51.5, lon: -0.1 })).toBe(0);
  });

  it("matches a known separation (0.01° of latitude ≈ 1.11 km)", () => {
    expect(distanceMetres({ lat: 51.5, lon: -0.1 }, { lat: 51.51, lon: -0.1 })).toBeCloseTo(1112, -1);
  });

  it("shrinks east–west distances with latitude", () => {
    const ew = distanceMetres({ lat: 51.5, lon: -0.1 }, { lat: 51.5, lon: -0.09 });
    expect(ew).toBeGreaterThan(680);
    expect(ew).toBeLessThan(700);
  });

  it("formats without false precision", () => {
    expect(formatDistance(12)).toBe("Under 50 m");
    expect(formatDistance(454)).toBe("450 m");
    expect(formatDistance(996)).toBe("1.0 km");
    expect(formatDistance(1_349)).toBe("1.3 km");
    expect(formatDistance(12_600)).toBe("13 km");
    expect(formatDistance(Number.NaN)).toBe("");
  });
});

describe("explore filters", () => {
  it("shows every station, closed ones included, with no filters", () => {
    expect(matchesFilters(station({ operational: false }), f())).toBe(true);
    expect(markerLevel(station({ operational: false }), f())).toBe("closed");
  });

  it("uses free docks in docks mode", () => {
    const s = station({ bikes: 0, emptyDocks: 2 });
    expect(relevantCount(s, f({ mode: "docks" }))).toBe(2);
    expect(markerLevel(s, f({ mode: "docks" }))).toBe("low");
    expect(markerLevel(s, f())).toBe("none");
  });

  it("applies the minimum and drops closed stations once filtering", () => {
    expect(matchesFilters(station({ bikes: 3 }), f({ min: 4 }))).toBe(false);
    expect(matchesFilters(station({ bikes: 4 }), f({ min: 4 }))).toBe(true);
    expect(matchesFilters(station({ bikes: 9, operational: false }), f({ min: 1 }))).toBe(false);
  });

  it("requires at least one e-bike and never treats an unknown count as zero", () => {
    expect(matchesFilters(station({ eBikes: 0 }), f({ ebikesOnly: true }))).toBe(false);
    expect(matchesFilters(station({ eBikes: 2 }), f({ ebikesOnly: true }))).toBe(true);
    expect(relevantCount(station({ eBikes: null }), f({ ebikesOnly: true }))).toBeNull();
    expect(markerLevel(station({ eBikes: null }), f({ ebikesOnly: true }))).toBe("unknown");
    expect(matchesFilters(station({ eBikes: null }), f({ ebikesOnly: true }))).toBe(false);
  });

  it("ignores the e-bike filter in docks mode", () => {
    expect(relevantCount(station({ eBikes: 0, emptyDocks: 7 }), f({ mode: "docks", ebikesOnly: true }))).toBe(7);
  });

  it("ranks by distance with a location, by name without", () => {
    const near = station({ id: "a", name: "Zeta", lat: 51.5, lon: -0.1 });
    const far = station({ id: "b", name: "Alpha", lat: 51.52, lon: -0.1 });
    expect(rankStations([far, near], { lat: 51.5, lon: -0.1 }).map((r) => r.station.id)).toEqual(["a", "b"]);
    const byName = rankStations([near, far], null);
    expect(byName.map((r) => r.station.id)).toEqual(["b", "a"]);
    expect(byName[0].distance).toBeNull();
  });
});

describe("map features", () => {
  it("includes only matching stations and labels the relevant count", () => {
    const fc = toStationFeatures(
      [station({ id: "x", bikes: 0 }), station({ id: "y", bikes: 6 }), station({ id: "z", operational: false })],
      f({ min: 1 }),
    );
    expect(fc.features.map((ft) => ft.properties.id)).toEqual(["y"]);
    expect(fc.features[0].properties).toMatchObject({ level: "ok", label: "6" });
    expect(fc.features[0].geometry.coordinates).toEqual([-0.10997, 51.529163]);
  });

  it("leaves closed stations unlabelled", () => {
    const fc = toStationFeatures([station({ operational: false })], f());
    expect(fc.features[0].properties).toMatchObject({ level: "closed", label: "" });
  });
});

describe("explore URL state", () => {
  it("parses the palette deep links", () => {
    const s = parseExploreParams(new URLSearchParams("mode=docks&locate=1"));
    expect(s).toEqual({ station: null, filters: { mode: "docks", ebikesOnly: false, min: 0 }, locate: true });
  });

  it("rejects unexpected values", () => {
    const s = parseExploreParams(new URLSearchParams("station=<script>&mode=cars&min=7"));
    expect(s.station).toBeNull();
    expect(s.filters).toEqual(DEFAULT_FILTERS);
  });

  it("round-trips state and omits defaults and locate", () => {
    const state = { station: "BikePoints_377", filters: f({ ebikesOnly: true, min: 4 }) };
    const q = exploreQuery(state);
    expect(q).toBe("?station=BikePoints_377&ebikes=1&min=4");
    const back = parseExploreParams(new URLSearchParams(q));
    expect(back).toEqual({ ...state, locate: false });
    expect(exploreQuery({ station: null, filters: DEFAULT_FILTERS })).toBe("");
  });

  it("drops the e-bike flag in docks mode", () => {
    expect(exploreQuery({ station: null, filters: f({ mode: "docks", ebikesOnly: true }) })).toBe("?mode=docks");
  });
});
