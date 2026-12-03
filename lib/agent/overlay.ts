import type { LatLon } from "@/lib/explore/distance";

import type { ResponseBlock, Run } from "./types";

export interface RunOverlay {
  pins: { lat: number; lon: number; kind: "origin" | "destination" | "pick" | "alt"; label: string }[];
  legs: { from: LatLon; to: LatLon; mode: "walk" | "cycle" }[];
  /** Points the map should frame. */
  frame: LatLon[];
  /** Station ids in this answer, primary first. */
  stationIds: string[];
}

/** What the context map should show for a run: derived only from the run's real results. */
export function overlayForRun(run: Run | null | undefined): RunOverlay | null {
  if (!run || run.status !== "completed") return null;
  for (const block of run.blocks) {
    const o = overlayForBlock(block);
    if (o) return o;
  }
  return null;
}

function overlayForBlock(block: ResponseBlock): RunOverlay | null {
  if (block.type === "recommendations") {
    const items = block.result.items;
    const pins: RunOverlay["pins"] = items.map((it, i) => ({ lat: it.station.lat, lon: it.station.lon, kind: i === 0 ? "pick" : "alt", label: String(i + 1) }));
    if (block.origin.source !== "bikepoint") pins.push({ lat: block.origin.lat, lon: block.origin.lon, kind: "origin", label: block.origin.label });
    return {
      pins,
      legs: items[0] ? [{ from: block.origin, to: items[0].station, mode: block.purpose === "pickup" ? "walk" : "cycle" }] : [],
      frame: [block.origin, ...items.slice(0, 3).map((i) => i.station)],
      stationIds: items.map((i) => i.station.id),
    };
  }
  if (block.type === "journey") {
    const { pickup, dropoff } = block;
    return {
      pins: [
        { lat: block.origin.lat, lon: block.origin.lon, kind: "origin", label: block.origin.label },
        { lat: block.destination.lat, lon: block.destination.lon, kind: "destination", label: block.destination.label },
        ...block.pickupAlternatives.map((a) => ({ lat: a.station.lat, lon: a.station.lon, kind: "alt" as const, label: "B" })),
        ...block.dropoffAlternatives.map((a) => ({ lat: a.station.lat, lon: a.station.lon, kind: "alt" as const, label: "B" })),
        { lat: pickup.station.lat, lon: pickup.station.lon, kind: "pick", label: "P" },
        { lat: dropoff.station.lat, lon: dropoff.station.lon, kind: "pick", label: "R" },
      ],
      legs: block.legs.map((l) => ({ from: l.from, to: l.to, mode: l.mode })),
      frame: [block.origin, block.destination, pickup.station, dropoff.station],
      stationIds: [pickup.station.id, dropoff.station.id, ...block.pickupAlternatives.map((a) => a.station.id), ...block.dropoffAlternatives.map((a) => a.station.id)],
    };
  }
  if (block.type === "station") {
    return { pins: [{ lat: block.station.lat, lon: block.station.lon, kind: "pick", label: "1" }], legs: [], frame: [block.station], stationIds: [block.station.id] };
  }
  if (block.type === "explanation") {
    const s = block.item.station;
    return { pins: [{ lat: s.lat, lon: s.lon, kind: "pick", label: "1" }], legs: [], frame: [s], stationIds: [s.id] };
  }
  return null;
}
