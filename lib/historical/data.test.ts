import { describe, expect, it } from "vitest";

import {
  coverageDays,
  coverageLabel,
  historicalMetadata,
  historicalNetwork,
  hourlyPatterns,
  parseExportDate,
  stationHistory,
  weekdayPatterns,
} from "./data";

describe("historical exports", () => {
  it("loads metadata that matches the station summary", () => {
    expect(historicalMetadata.uniqueStations).toBe(stationHistory.size);
    expect(historicalMetadata.totalObservations).toBeGreaterThan(0);
  });

  it("orders hourly patterns 0–23 and marks absent hours as not covered", () => {
    expect(hourlyPatterns.map((h) => h.hour)).toEqual(Array.from({ length: 24 }, (_, i) => i));
    for (const h of hourlyPatterns) {
      if (h.covered) expect(h.sampleCount).toBeGreaterThan(0);
    }
  });

  it("orders weekdays Monday-first and never fabricates missing days", () => {
    expect(weekdayPatterns.map((d) => d.day)).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
    const missing = weekdayPatterns.filter((d) => !d.covered);
    for (const d of missing) {
      expect(d.coverage).toBe("missing");
      expect("sampleCount" in d).toBe(false);
    }
  });

  it("flags Wednesday as a partial day in the May 2022 sample", () => {
    // The window ends 2022-05-04 00:47, so Wednesday has only a few snapshots.
    const wed = weekdayPatterns.find((d) => d.day === "Wed");
    expect(wed?.coverage).toBe("partial");
    expect(weekdayPatterns.filter((d) => d.coverage === "full").map((d) => d.day)).toEqual(["Mon", "Tue", "Sun"]);
  });

  it("keeps the network rates within 0–100%", () => {
    expect(historicalNetwork.emptyRatePercent).toBeGreaterThanOrEqual(0);
    expect(historicalNetwork.fullRatePercent).toBeLessThanOrEqual(100);
  });
});

describe("coverage helpers", () => {
  it("parses naive export timestamps without timezone conversion", () => {
    expect(parseExportDate("2022-05-04 00:47:52")).toEqual({ year: 2022, month: 5, day: 4, time: "00:47" });
  });

  it("labels the window", () => {
    expect(coverageLabel()).toBe("1–4 May 2022");
    expect(coverageDays()).toBe(4);
  });

  it("labels windows that cross a month", () => {
    const meta = { ...historicalMetadata, rangeStart: "2022-04-29 10:00:00", rangeEnd: "2022-05-02 09:00:00" };
    expect(coverageLabel(meta)).toBe("29 Apr 2022 – 2 May 2022");
    expect(coverageDays(meta)).toBe(4);
  });
});
