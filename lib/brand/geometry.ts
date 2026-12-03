/**
 * CyclePulse logomark geometry — the single source of truth.
 *
 * Every logo asset (React component, SVG files, favicons, PWA icons, Open
 * Graph image) is drawn from these paths, so the mark never drifts between
 * surfaces. All coordinates sit on a 32 × 32 grid.
 *
 * Construction:
 *  - "C": a 280° arc (radius 10.5, centred at 16,16), open to the right.
 *  - "Pulse": a signal that leaves the inner wall of the C, spikes up and
 *    down once, then exits through the opening.
 *  - "Dock": a terminal dot just outside the opening, where the signal lands
 *    (a docking point).
 *
 * Two optical sizes exist. `full` is used at 32px and above. `micro` removes
 * the second spike and thickens the strokes so the mark stays legible as a
 * 16px favicon.
 *
 * This file must stay free of runtime TypeScript-only syntax so that Node can
 * execute it directly (scripts/generate-brand-assets.mts imports it).
 */

export const MARK_VIEWBOX = "0 0 32 32";

export interface MarkGeometry {
  /** The C arc. */
  c: string;
  /** The pulse line. */
  pulse: string;
  /** Terminal dock dot: [cx, cy, r]. */
  dot: readonly [number, number, number];
  /** Stroke width, in grid units. */
  stroke: number;
}

export const MARK_FULL: MarkGeometry = {
  c: "M24.04 9.25A10.5 10.5 0 1 0 24.04 22.75",
  pulse: "M5.5 16H10.5L13 10L16.5 22L19 16H25.5",
  dot: [27.5, 16, 2.6],
  stroke: 3.4,
};

export const MARK_MICRO: MarkGeometry = {
  c: "M24.3 9.6A10.5 10.5 0 1 0 24.3 22.4",
  pulse: "M5.5 16H12L16 9.6L20 16H24.5",
  dot: [27.4, 16, 3.2],
  stroke: 5.2,
};

/** Path length of the full pulse, used to animate a stroke draw-on. */
export const MARK_FULL_PULSE_LENGTH = 40;

export const BRAND_COLORS = {
  forest: "#123D30",
  forestDeep: "#0B2A21",
  green: "#16A34A",
  lime: "#C6F36B",
  canvas: "#F7F8F5",
  ink: "#111827",
  white: "#FFFFFF",
} as const;

export type MarkTone = "brand" | "mono" | "inverted" | "auto";

/** Colours for C, pulse and dot in each tone. */
export const MARK_TONES = {
  /** Default, on light surfaces. */
  brand: { c: BRAND_COLORS.forest, pulse: BRAND_COLORS.green, dot: BRAND_COLORS.green },
  /** Single colour; uses currentColor in React and ink in static files. */
  mono: { c: "currentColor", pulse: "currentColor", dot: "currentColor" },
  /** On forest or other dark surfaces. */
  inverted: { c: BRAND_COLORS.canvas, pulse: BRAND_COLORS.lime, dot: BRAND_COLORS.lime },
  /** Follows the active theme via CSS variables (brand on light, inverted on dark). React only. */
  auto: { c: "var(--cp-mark-c)", pulse: "var(--cp-mark-pulse)", dot: "var(--cp-mark-pulse)" },
} as const;

/** App tile: forest square with the inverted mark at 78% scale. */
export const TILE = {
  radius: 7.5,
  markScale: 0.78,
  fill: BRAND_COLORS.forest,
} as const;

export const WORDMARK = "CyclePulse";
