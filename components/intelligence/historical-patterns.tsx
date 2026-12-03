"use client";

import { Block } from "@/components/agent/blocks";
import type { HistorySummary } from "@/lib/historical/summary";

const NO_ACTIONS = { send: () => {}, retry: () => {}, showOnMap: () => {} };

/** The agent's historical-pattern card, reused with the same caveats. */
export function HistoricalPatterns({ data }: { data: HistorySummary }) {
  return <Block block={{ type: "history", view: "patterns", data, live: null }} actions={NO_ACTIONS} />;
}
