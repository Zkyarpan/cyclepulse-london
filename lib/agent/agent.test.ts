import { describe, expect, it, vi } from "vitest";

import { DEFAULT_WEIGHTS, rankStations } from "@/lib/recommend/engine";
import type { CompactNetwork, CompactStation } from "@/lib/tfl/compact";
import { parsePlaceMatches, tidyPlaceName } from "@/lib/tfl/places-parse";

import { executeRun } from "./engine";
import { classifyIntent } from "./intent";
import type { AgentEnv, AgentMemory, Run } from "./types";

const NOW = Date.parse("2026-12-03T05:00:00Z");

function st(id: string, lat: number, lon: number, over: Partial<CompactStation> = {}): CompactStation {
  return { id, name: id, area: "Test", lat, lon, bikes: 8, eBikes: 1, emptyDocks: 8, totalDocks: 16, operational: true, reportedAt: null, ...over };
}

// A small grid around Waterloo (51.5033, -0.1145).
const NETWORK: CompactNetwork = {
  fetchedAt: new Date(NOW - 30_000).toISOString(),
  latestReportAt: null,
  rejectedCount: 0,
  stations: [
    st("near-empty", 51.5034, -0.1146, { bikes: 0, emptyDocks: 16 }),
    st("near-few", 51.5040, -0.1150, { bikes: 2, emptyDocks: 14 }),
    st("mid-plenty", 51.5060, -0.1150, { bikes: 14, emptyDocks: 2 }),
    st("mid-plenty-2", 51.5062, -0.1155, { bikes: 9, emptyDocks: 0 }),
    st("closed", 51.5035, -0.1144, { operational: false, bikes: 20 }),
    st("bridge", 51.5059, -0.0868, { name: "Tooley Street", bikes: 5, emptyDocks: 10 }),
    st("bridge-2", 51.5062, -0.0880, { bikes: 1, emptyDocks: 3 }),
  ],
};

function env(over: Partial<AgentEnv> = {}): AgentEnv {
  return {
    loadStations: vi.fn(async () => NETWORK),
    geolocate: vi.fn(async () => ({ lat: 51.5033, lon: -0.1145, accuracy: 20 })),
    searchPlaces: vi.fn(async (q: string) => (/london bridge/.test(q) ? [{ id: "HUBLBG", name: "London Bridge", lat: 51.505881, lon: -0.086807, modes: ["tube"] }] : [])),
    loadHistory: vi.fn(async () => {
      throw new Error("not needed");
    }),
    commutes: () => [],
    preferences: () => ({ ebike: false, radiusM: 800, weights: DEFAULT_WEIGHTS }),
    now: () => NOW,
    ...over,
  };
}

const run = (request: string, e = env(), memory: AgentMemory = {}, signal = new AbortController().signal, onUpdate?: (r: Run) => void) =>
  executeRun({ request, env: e, memory, signal, onUpdate });

describe("intent classification (examples from the brief)", () => {
  const cases: [string, string, Record<string, unknown>?][] = [
    ["Find me a bicycle nearby.", "find_bike", { near: { kind: "device" } }],
    ["I want to cycle to London Bridge.", "plan_journey", { to: { kind: "text", text: "london bridge" } }],
    ["Where can I return my bicycle?", "find_dock"],
    ["Find a station with more available bikes.", "find_bike", { plenty: true }],
    ["Show me alternative docking stations.", "alternatives"],
    ["Check my usual commute.", "commute"],
    ["Why is this station recommended?", "explain"],
    ["Show historical availability patterns.", "history_patterns"],
    ["Which stations frequently run out of bikes?", "history_empty"],
  ];
  it.each(cases)("%s → %s", (text, kind, extra) => {
    const intent = classifyIntent(text);
    expect(intent.kind).toBe(kind);
    if (extra) expect(intent).toMatchObject(extra);
  });

  it("extracts places, origins and e-bike preference", () => {
    expect(classifyIntent("find an e-bike near Hyde Park")).toMatchObject({ kind: "find_bike", ebike: true, near: { kind: "text", text: "hyde park" } });
    expect(classifyIntent("from Waterloo to King's Cross please")).toMatchObject({
      kind: "plan_journey",
      near: { kind: "text", text: "waterloo" },
      to: { kind: "text", text: "king's cross" },
    });
    expect(classifyIntent("free docks near Borough Market")).toMatchObject({ kind: "find_dock", near: { kind: "text", text: "borough market" } });
    expect(classifyIntent("how many bikes at Waterloo Bridge")).toMatchObject({ kind: "station_status", station: "waterloo bridge" });
  });

  it("falls back to unknown rather than guessing", () => {
    expect(classifyIntent("what is the meaning of life").kind).toBe("unknown");
    expect(classifyIntent("").kind).toBe("unknown");
  });
});

describe("recommendation engine", () => {
  const base = { purpose: "pickup" as const, origin: { lat: 51.5033, lon: -0.1145 }, fetchedAt: NETWORK.fetchedAt, now: NOW };

  it("never recommends empty or closed stations", () => {
    const ids = rankStations(NETWORK.stations, base).items.map((i) => i.station.id);
    expect(ids).not.toContain("near-empty");
    expect(ids).not.toContain("closed");
  });

  it("prefers a well-stocked station slightly further away over a nearly empty one next door", () => {
    const top = rankStations(NETWORK.stations, base).items[0];
    expect(top.station.id).toBe("mid-plenty");
    expect(top.score).toBeGreaterThan(0);
    expect(top.score).toBeLessThanOrEqual(100);
  });

  it("exposes every component with weights that sum to 1", () => {
    const top = rankStations(NETWORK.stations, base).items[0];
    expect(top.components.map((c) => c.key)).toEqual(["availability", "proximity", "backups", "freshness"]);
    expect(top.components.reduce((s, c) => s + c.weight, 0)).toBeCloseTo(1);
    expect(top.components.find((c) => c.key === "proximity")?.reason).toMatch(/straight line/);
  });

  it("scores stale data lower and says so", () => {
    const fresh = rankStations(NETWORK.stations, base).items[0];
    const stale = rankStations(NETWORK.stations, { ...base, now: NOW + 20 * 60_000 }).items[0];
    expect(stale.score).toBeLessThan(fresh.score);
    expect(stale.components.find((c) => c.key === "freshness")).toMatchObject({ value: 0 });
  });

  it("uses free docks for returns and rejects invalid weights", () => {
    const top = rankStations(NETWORK.stations, { ...base, purpose: "return" }).items[0];
    expect(top.count).toBe(top.station.emptyDocks);
    expect(() => rankStations(NETWORK.stations, { ...base, weights: { availability: -1, proximity: 1, backups: 0, freshness: 0 } })).toThrow(RangeError);
  });
});

describe("workflow engine", () => {
  it("runs a nearby-bike request through real tool steps", async () => {
    const statuses: string[] = [];
    const { run: r, memory } = await run("Find me a bicycle nearby", env(), {}, undefined, (u) => statuses.push(u.status));
    expect(r.status).toBe("completed");
    expect(r.steps.map((s) => s.tool)).toEqual(["live.fetch_stations", "location.resolve", "stations.find_bikes", "recommend.backups"]);
    expect(r.steps.every((s) => s.status === "done")).toBe(true);
    expect(statuses).toEqual(expect.arrayContaining(["planning", "fetching", "analysing", "completed"]));
    expect(r.blocks[0]).toMatchObject({ type: "recommendations", purpose: "pickup" });
    expect(memory.last?.items[0].station.id).toBe("mid-plenty");
    expect(r.fetchedAt).toBe(NETWORK.fetchedAt);
  });

  it("retries a failing TfL fetch once, then fails honestly", async () => {
    const loadStations = vi.fn(async () => {
      throw new Error("503");
    });
    const { run: r } = await run("Find me a bicycle nearby", env({ loadStations }));
    expect(loadStations).toHaveBeenCalledTimes(2);
    expect(r.status).toBe("failed");
    expect(r.steps[0]).toMatchObject({ status: "failed", attempts: 2 });
    expect(r.blocks).toEqual([{ type: "error", message: expect.stringMatching(/couldn’t be loaded from TfL/), retryable: true }]);
  });

  it("cancels mid-run without completing later steps", async () => {
    const controller = new AbortController();
    const geolocate = vi.fn(
      (signal: AbortSignal) =>
        new Promise<never>((_, reject) => signal.addEventListener("abort", () => reject(new DOMException("Cancelled", "AbortError")))),
    );
    const pending = run("Find me a bicycle nearby", env({ geolocate }), {}, controller.signal);
    await new Promise((r) => setTimeout(r, 10));
    controller.abort();
    const { run: r } = await pending;
    expect(r.status).toBe("cancelled");
    expect(r.steps.map((s) => s.status)).toEqual(["done", "cancelled"]);
    expect(r.blocks).toEqual([]);
  });

  it("reports location denial as a clear failure", async () => {
    const geolocate = vi.fn(async () => {
      throw new Error("denied");
    });
    const { run: r } = await run("bikes near me", env({ geolocate }));
    expect(r.status).toBe("failed");
    expect(r.error).toMatch(/naming a place/);
  });

  it("plans a journey with straight-line legs and alternatives", async () => {
    const { run: r } = await run("I want to cycle to London Bridge");
    expect(r.status).toBe("completed");
    const journey = r.blocks[0];
    expect(journey.type).toBe("journey");
    if (journey.type !== "journey") return;
    expect(journey.destination).toMatchObject({ label: "London Bridge", source: "tfl-place" });
    expect(journey.legs.map((l) => l.mode)).toEqual(["walk", "cycle", "walk"]);
    expect(journey.dropoff.station.id).toBe("bridge");
    expect(r.steps.find((s) => s.tool === "journey.generate")?.summary).toMatch(/straight line/);
  });

  it("falls back to docking-station names when place search fails", async () => {
    const searchPlaces = vi.fn(async () => {
      throw new Error("offline");
    });
    const { run: r } = await run("cycle to Tooley Street", env({ searchPlaces }));
    expect(r.status).toBe("completed");
    const resolve = r.steps.filter((s) => s.tool === "location.resolve")[1];
    expect(resolve.summary).toMatch(/docking station name/);
  });

  it("asks for clarification instead of inventing context", async () => {
    for (const q of ["Why is this station recommended?", "Show me alternative stations", "Check my usual commute", "blah blah"]) {
      const { run: r } = await run(q);
      expect(r.status).toBe("completed");
      expect(r.steps).toEqual([]);
      expect(r.blocks[0].type).toBe("clarify");
    }
  });

  it("checks a saved commute from its stored places without geocoding or location", async () => {
    const commutes = [
      { id: "c1", name: "Other", from: { label: "A", lat: 51.5, lon: -0.1, source: "tfl-place" as const }, to: { label: "B", lat: 51.51, lon: -0.09, source: "tfl-place" as const } },
      { id: "c2", name: "Work", from: { label: "Waterloo", lat: 51.5033, lon: -0.1145, source: "tfl-place" as const }, to: { label: "London Bridge", lat: 51.5059, lon: -0.0868, source: "tfl-place" as const } },
    ];
    const e = env({ commutes: () => commutes });
    const { run: r } = await executeRun({
      request: "Check my commute",
      intent: { kind: "commute", commute: "c2", ebike: false, plenty: false, rule: "structured" },
      env: e,
      memory: {},
      signal: new AbortController().signal,
    });
    expect(r.status).toBe("completed");
    expect(e.searchPlaces).not.toHaveBeenCalled();
    expect(e.geolocate).not.toHaveBeenCalled();
    expect(r.steps.map((s) => s.tool)).not.toContain("location.resolve");
    const journey = r.blocks.find((b) => b.type === "journey");
    expect(journey && journey.type === "journey" && [journey.origin.label, journey.destination.label, journey.origin.source]).toEqual(["Waterloo", "London Bridge", "saved"]);
  });

  it("explains and finds alternatives using session memory", async () => {
    const first = await run("Find me a bicycle nearby");
    const why = await run("Why is this station recommended?", env(), first.memory);
    expect(why.run.blocks[0]).toMatchObject({ type: "explanation", item: { station: { id: "mid-plenty" } } });
    const alt = await run("Show me alternative stations", env(), first.memory);
    const rec = alt.run.blocks.find((b) => b.type === "recommendations");
    expect(rec && rec.type === "recommendations" && rec.result.items.map((i) => i.station.id)).not.toContain("mid-plenty");
    expect(alt.run.steps.map((s) => s.tool)).toEqual(["live.fetch_stations", "stations.find_bikes"]);
  });

  it("rejects invalid tool arguments before running the tool", async () => {
    const searchPlaces = vi.fn(async () => []);
    const e = env({ searchPlaces });
    // A structured caller (e.g. a future LLM adapter) passes a one-letter place: the tool's schema rejects it.
    const { run: r } = await executeRun({
      request: "bikes near x",
      env: e,
      memory: {},
      signal: new AbortController().signal,
      intent: { kind: "find_bike", near: { kind: "text", text: "x" }, ebike: false, plenty: false, rule: "test" },
    });
    expect(searchPlaces).not.toHaveBeenCalled();
    expect(r.status).toBe("failed");
    expect(r.steps[1]).toMatchObject({ tool: "location.resolve", status: "failed", error: expect.stringMatching(/^Invalid input/) });
  });

  it("does not guess when a request is too vague", async () => {
    const { run: r } = await run("cycle to x");
    expect(r.blocks[0].type).toBe("clarify");
  });
});

describe("TfL place search parsing", () => {
  it("keeps London matches, tidies names, puts hubs first and drops duplicates", () => {
    const places = parsePlaceMatches({
      matches: [
        { id: "910GWLOO", name: "Waterloo (Merseyside) Rail Station", lat: 53.47, lon: -3.02, modes: ["national-rail"] },
        { id: "490000119F", name: "Hyde Park Corner", lat: 51.50209, lon: -0.15068, modes: ["bus"] },
        { id: "490000119K", name: "Hyde Park Corner", lat: 51.50135, lon: -0.15105, modes: ["bus"] },
        { id: "HUBWAT", name: "Waterloo", lat: 51.504269, lon: -0.113356, modes: ["tube"] },
        { id: "bad", name: "No coords" },
      ],
    });
    expect(places.map((p) => p.id)).toEqual(["HUBWAT", "490000119F"]);
    expect(tidyPlaceName("Hyde Park Corner Underground Station")).toBe("Hyde Park Corner");
    expect(() => parsePlaceMatches({ nope: true })).toThrow();
  });
});
