const intFmt = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
const timeFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" });
const dateTimeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export const formatInt = (n: number) => intFmt.format(n);

export const formatDecimal = (n: number, digits = 1) =>
  new Intl.NumberFormat("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);

/** London wall-clock time, e.g. "04:12". */
export const formatLondonTime = (iso: string) => timeFmt.format(new Date(iso));

/** e.g. "3 Dec, 04:12". */
export const formatLondonDateTime = (iso: string) => dateTimeFmt.format(new Date(iso));

export function formatAge(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}

/** Freshness of data fetched from TfL by this server. */
export type Freshness = "live" | "delayed" | "stale";

export const FRESHNESS_THRESHOLDS = {
  /** Our server cache refreshes every 60 s; allow a few cycles before warning. */
  delayedAfterMs: 5 * 60_000,
  staleAfterMs: 15 * 60_000,
} as const;

export function freshnessOf(ageMs: number): Freshness {
  if (ageMs >= FRESHNESS_THRESHOLDS.staleAfterMs) return "stale";
  if (ageMs >= FRESHNESS_THRESHOLDS.delayedAfterMs) return "delayed";
  return "live";
}
