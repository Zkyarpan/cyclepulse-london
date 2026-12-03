import type { CompactStation } from "@/lib/tfl/compact";

/** Lower-case and strip diacritics so "Saint Pancras" ≈ "saint pancras" and "café" ≈ "cafe". */
export function normalise(s: string): string {
  return s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** How well a station matches a normalised query; lower is better, -1 is no match. */
export function matchScore(station: Pick<CompactStation, "name" | "area">, q: string): number {
  const name = normalise(station.name);
  const area = normalise(station.area);
  if (name.startsWith(q)) return 0;
  if (name.split(/[\s,'-]+/).some((w) => w.startsWith(q))) return 1;
  if (name.includes(q)) return 2;
  if (area.startsWith(q)) return 3;
  if (area.includes(q)) return 4;
  return -1;
}

/** Prefix matches on name words rank above substring matches; area matches last. */
export function searchStations(stations: CompactStation[], query: string, limit = 40): CompactStation[] {
  const q = normalise(query.trim());
  if (q.length < 2) return [];
  const scored: { s: CompactStation; score: number }[] = [];
  for (const s of stations) {
    const score = matchScore(s, q);
    if (score >= 0) scored.push({ s, score });
  }
  scored.sort((a, b) => a.score - b.score || a.s.name.localeCompare(b.s.name));
  return scored.slice(0, limit).map((x) => x.s);
}
