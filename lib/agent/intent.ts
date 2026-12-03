/**
 * Deterministic intent routing. No language model is involved: requests are
 * matched against ordered rules, and the rule that matched is reported so the
 * activity log can show exactly how a request was understood.
 *
 * A future LLM adapter may produce the same `Intent` shape (validated by
 * `intentSchema`), but nothing here pretends one is connected.
 */
import { z } from "zod";

export const INTENT_KINDS = [
  "find_bike",
  "find_dock",
  "plan_journey",
  "alternatives",
  "explain",
  "station_status",
  "history_patterns",
  "history_empty",
  "commute",
  "help",
  "unknown",
] as const;
export type IntentKind = (typeof INTENT_KINDS)[number];

/** Where a request is anchored: the user's device location, or a place name to resolve. */
export const placeRefSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("device") }),
  z.object({ kind: z.literal("text"), text: z.string().trim().min(2).max(60) }),
]);
export type PlaceRef = z.infer<typeof placeRefSchema>;

export const intentSchema = z.object({
  kind: z.enum(INTENT_KINDS),
  /** Origin for nearby searches and journeys. */
  near: placeRefSchema.optional(),
  /** Journey destination. */
  to: placeRefSchema.optional(),
  /** Station name for status questions. */
  station: z.string().trim().min(2).max(60).optional(),
  /** Saved commute id, for structured requests from the Commutes workspace. */
  commute: z.string().min(1).max(40).optional(),
  ebike: z.boolean().default(false),
  /** Prefer well-stocked stations ("more bikes"). */
  plenty: z.boolean().default(false),
  /** Identifier of the rule that matched, for the activity log. */
  rule: z.string(),
});
export type Intent = z.infer<typeof intentSchema>;

const DEVICE = /\b(near me|nearby|close to me|close by|around me|around here|near here|here|my location|where i am)\b/;
/** Words that end a place phrase ("to London Bridge please" → "London Bridge"). */
const TRAILING = /\b(please|thanks|thank you|now|today|tonight|asap|quickly|by bike|on a bike|with an e-?bike)\b.*$/;

function clean(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[?!.]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function placeText(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const t = raw
    .replace(TRAILING, "")
    .replace(/^(the|a)\s+/, "")
    .replace(/[,;]+$/, "")
    .trim();
  return t.length >= 2 && t.length <= 60 ? t : undefined;
}

/** "near Waterloo", "at King's Cross", "around Hyde Park" → place; "near me" → device. */
function anchor(text: string): PlaceRef | undefined {
  if (DEVICE.test(text)) return { kind: "device" };
  const m = text.match(/\b(?:near|around|by|at|in|close to)\s+(?!me\b)([a-z0-9' &.-]{2,60})$/);
  const place = placeText(m?.[1]);
  return place ? { kind: "text", text: place } : undefined;
}

export function classifyIntent(input: string): Intent {
  const text = clean(input);
  const ebike = /\be-?bikes?\b|\belectric\b/.test(text);
  const base = { ebike, plenty: false } as const;
  const result = (partial: Omit<Intent, "ebike" | "plenty"> & Partial<Pick<Intent, "ebike" | "plenty">>): Intent =>
    intentSchema.parse({ ...base, ...partial });

  if (text.length < 2) return result({ kind: "unknown", rule: "empty" });

  if (/^(help|what can you do|what can i ask|how does this work|hi|hello|hey)\b/.test(text)) {
    return result({ kind: "help", rule: "help" });
  }

  if (/\bwhy\b|\bexplain\b|\bhow (was|did|is) (this|that|it) (chosen|picked|ranked|scored|recommended)/.test(text)) {
    return result({ kind: "explain", rule: "explain" });
  }

  if (
    /\b(often|frequently|usually|regularly|most|tend to|always)\b.*\b(run out|empty|no bikes|full)\b|\b(run out|empty|full)\b.*\b(often|frequently|most)\b|\bproblem stations\b/.test(
      text,
    )
  ) {
    return result({ kind: "history_empty", rule: "history:frequently-empty" });
  }

  if (/\b(histor\w*|patterns?|trends?|typical\w*|by hour|time of day|in 2022|past data)\b/.test(text)) {
    return result({ kind: "history_patterns", rule: "history:patterns" });
  }

  if (/\bcommutes?\b|\busual (journey|route|trip|ride)\b|\bmy (route|journey) to work\b/.test(text)) {
    return result({ kind: "commute", rule: "commute" });
  }

  if (/\b(alternatives?|other stations?|another station|backups?|somewhere else|instead)\b/.test(text)) {
    return result({ kind: "alternatives", rule: "alternatives" });
  }

  // Journeys: "cycle to X", "from A to B", "get to X", "route to X".
  const fromTo = text.match(/\bfrom\s+(.+?)\s+to\s+(.+)$/);
  if (fromTo) {
    const from = placeText(fromTo[1]);
    const to = placeText(fromTo[2]);
    if (to) {
      return result({
        kind: "plan_journey",
        near: from ? (DEVICE.test(from) ? { kind: "device" } : { kind: "text", text: from }) : { kind: "device" },
        to: { kind: "text", text: to },
        rule: "journey:from-to",
      });
    }
  }
  const toOnly = text.match(/\b(?:cycle|ride|bike|go|get|travel|head|journey|route|way|directions)\b.*?\bto\s+(.+)$/) ?? text.match(/^to\s+(.+)$/);
  if (toOnly) {
    const to = placeText(toOnly[1]);
    if (to && !/^(return|dock|park|leave|drop|hire|rent|find|get a)\b/.test(to)) {
      return result({ kind: "plan_journey", near: { kind: "device" }, to: { kind: "text", text: to }, rule: "journey:to" });
    }
  }

  if (
    /\b(return|drop off|drop|park|dock|leave)\b.*\b(bikes?|bicycles?|it)\b|\b(free|empty|open|available) docks?\b|\bwhere can i (return|park|dock|leave)\b|\bdocks? (near|nearby|around|at)\b/.test(
      text,
    )
  ) {
    return result({ kind: "find_dock", near: anchor(text) ?? { kind: "device" }, rule: "dock" });
  }

  const status = text.match(/\b(?:how many|availability|status|any bikes|bikes left)\b.*?\b(?:at|in)\s+(.+)$/);
  if (status) {
    const station = placeText(status[1]);
    if (station && !DEVICE.test(station)) return result({ kind: "station_status", station, rule: "station-status" });
  }

  const plenty = /\b(more|plenty of|lots of|most|many) (available )?(e-?)?bikes\b|\bbetter stocked\b|\bfuller station\b/.test(text);
  if (plenty || /\b(find|need|want|get|hire|rent|grab|where|any|nearest|closest)\b.*\b(e-?bikes?|bikes?|bicycles?|cycle)\b|\b(e-?bikes?|bikes?|bicycles?)\b.*\b(near|nearby|around|close)\b/.test(text)) {
    return result({ kind: "find_bike", near: anchor(text) ?? { kind: "device" }, plenty, rule: plenty ? "bike:plenty" : "bike" });
  }

  return result({ kind: "unknown", rule: "no-match" });
}
