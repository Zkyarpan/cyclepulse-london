/**
 * One classification used everywhere (markers, lists, legends, palette) so a
 * station never reads "low" in one place and "ok" in another.
 */
export type AvailabilityLevel = "none" | "low" | "ok";
export type AvailabilityMode = "bikes" | "docks";

/** 1–3 available counts as low. Documented in DESIGN_SYSTEM.md. */
export const LOW_MAX = 3;

export function availabilityLevel(count: number): AvailabilityLevel {
  if (count <= 0) return "none";
  if (count <= LOW_MAX) return "low";
  return "ok";
}

export const LEVEL_COPY: Record<AvailabilityMode, Record<AvailabilityLevel, string>> = {
  bikes: { ok: `${LOW_MAX + 1}+ bikes`, low: `1–${LOW_MAX} bikes`, none: "No bikes" },
  docks: { ok: `${LOW_MAX + 1}+ free docks`, low: `1–${LOW_MAX} free docks`, none: "No free docks" },
};

/** Tailwind classes per level. Fill for markers; ink for text on light surfaces. */
export const LEVEL_CLASS: Record<AvailabilityLevel, { dot: string; svg: string; ink: string; wash: string }> = {
  ok: { dot: "bg-ok", svg: "fill-ok", ink: "text-ok-ink", wash: "bg-ok-wash" },
  low: { dot: "bg-low", svg: "fill-low", ink: "text-low-ink", wash: "bg-low-wash" },
  none: { dot: "bg-out", svg: "fill-out", ink: "text-out-ink", wash: "bg-out-wash" },
};
