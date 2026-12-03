import { beforeEach, describe, expect, it } from "vitest";

import { DEFAULT_PREFERENCES, clearLocalData, getCommutes, getPreferences, saveCommute, setPreferences } from "./storage";

// Minimal browser stand-ins for the node test environment.
const store = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  },
  window: { dispatchEvent: () => true, addEventListener: () => {}, removeEventListener: () => {} },
});

const place = (label: string, lat: number, lon: number) => ({ label, lat, lon, source: "tfl-place" as const });

describe("local preferences and commutes", () => {
  beforeEach(() => clearLocalData());

  it("falls back to defaults when stored data is missing or invalid", () => {
    expect(getPreferences()).toEqual(DEFAULT_PREFERENCES);
    store.set("cp-prefs", JSON.stringify({ ebike: "yes", radiusM: 5 }));
    expect(getPreferences()).toEqual(DEFAULT_PREFERENCES);
  });

  it("round-trips valid preferences and rejects out-of-range ones", () => {
    setPreferences({ ...DEFAULT_PREFERENCES, ebike: true, radiusM: 1200 });
    expect(getPreferences()).toMatchObject({ ebike: true, radiusM: 1200 });
    expect(() => setPreferences({ ...DEFAULT_PREFERENCES, radiusM: 50 })).toThrow();
  });

  it("saves commutes between named places but never a device location", () => {
    saveCommute({ name: "Work", from: place("Waterloo", 51.5033, -0.1145), to: place("London Bridge", 51.5059, -0.0868) });
    expect(getCommutes().map((c) => c.name)).toEqual(["Work"]);
    expect(() =>
      saveCommute({ name: "Home", from: { label: "Your location", lat: 51.5, lon: -0.1, source: "device", accuracy: 20 }, to: place("Bank", 51.513, -0.089) }),
    ).toThrow();
    // A tampered entry with a device place invalidates the stored list rather than being trusted.
    store.set("cp-commutes", JSON.stringify([{ id: "x", name: "Tampered", from: { ...place("A", 51.5, -0.1), source: "device" }, to: place("B", 51.51, -0.09) }]));
    expect(getCommutes()).toEqual([]);
  });

  it("clears preferences and commutes", () => {
    setPreferences({ ...DEFAULT_PREFERENCES, ebike: true });
    saveCommute({ name: "Work", from: place("A", 51.5, -0.1), to: place("B", 51.51, -0.09) });
    clearLocalData();
    expect(getPreferences()).toEqual(DEFAULT_PREFERENCES);
    expect(getCommutes()).toEqual([]);
  });
});
