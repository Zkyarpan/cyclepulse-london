import { describe, expect, it } from "vitest";

import sample from "@/tests/fixtures/bikepoint-sample.json";

import { computeNetworkStats, parseBikePoint, parseBikePointResponse, splitCommonName } from "./parse";

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

function withProp(raw: (typeof sample)[number], key: string, value: string) {
  const c = clone(raw);
  const p = c.additionalProperties.find((x) => x.key === key);
  if (p) p.value = value;
  return c;
}

describe("splitCommonName", () => {
  it("splits on the last comma and trims TfL's stray spaces", () => {
    expect(splitCommonName("River Street , Clerkenwell")).toEqual({ name: "River Street", area: "Clerkenwell" });
  });
  it("keeps earlier commas in the name", () => {
    expect(splitCommonName("Strand, Charing Cross, Covent Garden")).toEqual({ name: "Strand, Charing Cross", area: "Covent Garden" });
  });
  it("handles names without an area", () => {
    expect(splitCommonName("Hyde Park Corner")).toEqual({ name: "Hyde Park Corner", area: "" });
  });
});

describe("parseBikePoint", () => {
  it("normalises a real TfL record", () => {
    const s = parseBikePoint(sample[0]);
    expect(s).toMatchObject({
      id: "BikePoints_1",
      name: "River Street",
      area: "Clerkenwell",
      bikes: 14,
      standardBikes: 14,
      eBikes: 0,
      emptyDocks: 0,
      totalDocks: 19,
      installed: true,
      locked: false,
    });
  });

  it("derives docks that are neither occupied nor free", () => {
    // 19 docks, 14 bikes, 0 empty → 5 unavailable (out of service)
    expect(parseBikePoint(sample[0])?.unavailableDocks).toBe(5);
    expect(parseBikePoint(sample[1])?.unavailableDocks).toBe(3);
  });

  it("never reports negative unavailable docks", () => {
    const s = parseBikePoint(withProp(sample[1], "NbEmptyDocks", "40"));
    expect(s?.unavailableDocks).toBe(0);
  });

  it("takes the newest availability timestamp as reportedAt", () => {
    expect(parseBikePoint(sample[0])?.reportedAt).toBe(new Date("2026-12-02T22:26:50.2Z").toISOString());
  });

  it.each([
    ["non-numeric bikes", withProp(sample[0], "NbBikes", "lots")],
    ["negative docks", withProp(sample[0], "NbDocks", "-1")],
    ["fractional empty docks", withProp(sample[0], "NbEmptyDocks", "2.5")],
    ["blank bikes", withProp(sample[0], "NbBikes", "")],
  ])("rejects %s", (_label, raw) => {
    expect(parseBikePoint(raw)).toBeNull();
  });

  it("rejects coordinates outside London", () => {
    expect(parseBikePoint({ ...clone(sample[0]), lat: 0, lon: 0 })).toBeNull();
  });

  it("rejects non-objects and missing fields", () => {
    expect(parseBikePoint(null)).toBeNull();
    expect(parseBikePoint({ id: "x" })).toBeNull();
  });

  it("treats a missing e-bike count as unknown, not zero", () => {
    const c = clone(sample[0]);
    c.additionalProperties = c.additionalProperties.filter((p) => p.key !== "NbEBikes");
    expect(parseBikePoint(c)?.eBikes).toBeNull();
  });
});

describe("parseBikePointResponse", () => {
  it("drops invalid and duplicate entries and counts them", () => {
    const fetchedAt = new Date("2026-12-03T04:00:00Z");
    const net = parseBikePointResponse([sample[0], sample[1], sample[0], { bad: true }], fetchedAt);
    expect(net.stations.map((s) => s.id)).toEqual(["BikePoints_1", "BikePoints_2"]);
    expect(net.rejectedCount).toBe(2);
    expect(net.fetchedAt).toBe(fetchedAt.toISOString());
    expect(net.latestReportAt).not.toBeNull();
  });

  it("throws on a non-array payload", () => {
    expect(() => parseBikePointResponse({ message: "rate limited" }, new Date())).toThrow(TypeError);
  });
});

describe("computeNetworkStats", () => {
  it("sums operational stations only", () => {
    const [a, b] = parseBikePointResponse(sample, new Date()).stations;
    const locked = { ...b, id: "BikePoints_999", locked: true, bikes: 50 };
    const stats = computeNetworkStats([a, b, locked]);
    expect(stats).toMatchObject({
      stationCount: 3,
      operationalStations: 2,
      bikes: 14,
      eBikes: 0,
      emptyDocks: 34,
      totalDocks: 56,
      unavailableDocks: 8,
      stationsWithoutBikes: 1,
      stationsWithoutDocks: 1,
    });
  });

  it("reports e-bikes as unknown when any station omits the count", () => {
    const [a] = parseBikePointResponse(sample, new Date()).stations;
    expect(computeNetworkStats([a, { ...a, id: "x", eBikes: null }]).eBikes).toBeNull();
  });
});
