import { describe, expect, it } from "vitest";

import sample from "@/tests/fixtures/bikepoint-sample.json";
import { NETWORK_VB_H, NETWORK_VB_W } from "@/lib/geo/network-frame";
import { LONDON_NETWORK_BOUNDS, aspectRatio } from "@/lib/geo/projection";

import { packStations, unpackStations } from "./packed";
import { parseBikePointResponse } from "./parse";

describe("packed network encoding", () => {
  const stations = parseBikePointResponse(sample, new Date()).stations;

  it("round-trips ids and counts", () => {
    const points = unpackStations(packStations(stations, 1000, 656));
    expect(points.map((p) => p.id)).toEqual(stations.map((s) => s.id));
    expect(points[0]).toMatchObject({ bikes: 14, eBikes: 0, emptyDocks: 0, totalDocks: 19, operational: true });
  });

  it("keeps unknown e-bike counts as null", () => {
    const packed = packStations([{ ...stations[0], eBikes: null }], 1000, 656);
    expect(unpackStations(packed)[0].eBikes).toBeNull();
  });

  it("marks locked stations as not operational", () => {
    const packed = packStations([{ ...stations[0], locked: true }], 1000, 656);
    expect(unpackStations(packed)[0].operational).toBe(false);
  });

  it("preserves unexpected id shapes", () => {
    const packed = packStations([{ ...stations[0], id: "Custom,Id;1" }], 1000, 656);
    expect(unpackStations(packed)[0].id).toBe("Custom,Id;1");
  });

  it("never emits non-finite coordinates", () => {
    const points = unpackStations(packStations(stations, NETWORK_VB_W, NETWORK_VB_H));
    for (const p of points) {
      expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
    }
  });

  it("is far smaller than JSON", () => {
    expect(packStations(stations, 1000, 656).length).toBeLessThan(JSON.stringify(stations).length / 8);
  });

  it("uses a map height that matches the projection aspect ratio", () => {
    expect(NETWORK_VB_H).toBe(Math.round(NETWORK_VB_W / aspectRatio(LONDON_NETWORK_BOUNDS)));
  });
});
