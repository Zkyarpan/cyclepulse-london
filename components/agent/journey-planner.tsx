"use client";

import { ArrowDataTransferVerticalIcon, Location01Icon, Route01Icon } from "@hugeicons/core-free-icons";
import { useCallback, useRef, useState } from "react";

import { Icon } from "@/components/ui/icon";
import type { Intent } from "@/lib/agent/intent";
import { usePreferences } from "@/lib/prefs/storage";
import { cn } from "@/lib/utils";

import { useAgent } from "./agent-provider";
import { ContextMap, type MapFocus } from "./context-map";
import { AgentAnswer } from "./workspace";

const field = "h-11 w-full rounded-xl bg-n-0 px-3.5 text-body text-ink ring-1 ring-n-200 placeholder:text-n-500 focus:ring-2 focus:ring-green/60 focus:outline-none";

/**
 * Structured journey requests. Runs through the same agent, tools and activity
 * log as the conversation; the form only removes the need to phrase a sentence.
 */
export function JourneyPlanner() {
  const agent = useAgent();
  const prefs = usePreferences();
  const [fromDevice, setFromDevice] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [ebike, setEbike] = useState<boolean | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const nonce = useRef(0);
  const mapRef = useRef<HTMLDivElement>(null);

  const wantEbike = ebike ?? prefs.ebike;
  const run = runId ? agent.runs[runId] : undefined;
  const busy = runId !== null && agent.activeRunId === runId;
  const valid = to.trim().length >= 2 && (fromDevice || from.trim().length >= 2);

  const submit = () => {
    if (!valid || busy) return;
    const intent: Intent = {
      kind: "plan_journey",
      near: fromDevice ? { kind: "device" } : { kind: "text", text: from.trim() },
      to: { kind: "text", text: to.trim() },
      ebike: wantEbike,
      plenty: false,
      rule: "structured",
    };
    const request = `${wantEbike ? "E-bike journey" : "Journey"} from ${fromDevice ? "my location" : from.trim()} to ${to.trim()}`;
    setRunId(agent.send(request, intent));
  };

  const showOnMap = useCallback((id: string, stationId?: string) => {
    setFocus({ runId: id, stationId, nonce: ++nonce.current });
    if (window.matchMedia("(max-width: 1023px)").matches) mapRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,44%)] lg:gap-8">
      <div className="min-w-0 space-y-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="space-y-4 rounded-2xl bg-n-0 p-4 ring-1 ring-n-200 md:p-5"
        >
          <div className="grid gap-3">
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <label htmlFor="jp-from" className="text-caption font-semibold text-ink">
                  From
                </label>
                <label className="flex items-center gap-2 text-caption text-n-600">
                  <input type="checkbox" checked={fromDevice} onChange={(e) => setFromDevice(e.target.checked)} className="size-4 accent-[var(--cp-forest)]" />
                  <Icon icon={Location01Icon} className="size-3.5" />
                  Use my location
                </label>
              </div>
              <input
                id="jp-from"
                value={fromDevice ? "" : from}
                onChange={(e) => setFrom(e.target.value)}
                disabled={fromDevice}
                maxLength={60}
                autoComplete="off"
                placeholder={fromDevice ? "Your device location, read once when you plan" : "Station, landmark or area, e.g. Waterloo"}
                className={cn(field, fromDevice && "bg-n-50 text-n-500")}
              />
            </div>
            <div className="flex justify-center">
              <button
                type="button"
                disabled={fromDevice}
                onClick={() => {
                  setFrom(to);
                  setTo(from);
                }}
                className="grid size-9 place-items-center rounded-full text-n-600 ring-1 ring-n-200 hover:text-ink disabled:opacity-40"
              >
                <Icon icon={ArrowDataTransferVerticalIcon} className="size-4" label="Swap start and destination" />
              </button>
            </div>
            <div>
              <label htmlFor="jp-to" className="mb-1.5 block text-caption font-semibold text-ink">
                To
              </label>
              <input id="jp-to" value={to} onChange={(e) => setTo(e.target.value)} maxLength={60} autoComplete="off" placeholder="e.g. King’s Cross" className={field} />
            </div>
          </div>
          <label className="flex items-center gap-2.5 text-ui text-ink">
            <input type="checkbox" checked={wantEbike} onChange={(e) => setEbike(e.target.checked)} className="size-4 accent-[var(--cp-forest)]" />
            Prefer e-bikes for the pickup
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={!valid || busy} className="inline-flex h-11 items-center gap-2 rounded-xl bg-forest px-4 text-ui font-semibold text-on-accent disabled:opacity-40">
              <Icon icon={Route01Icon} className="size-[18px]" />
              {busy ? "Planning…" : "Plan journey"}
            </button>
            {busy && (
              <button type="button" onClick={agent.cancel} className="h-11 rounded-xl px-4 text-ui font-semibold text-n-700 ring-1 ring-n-200 hover:bg-n-100">
                Cancel
              </button>
            )}
          </div>
          <p className="text-caption text-n-500">
            Places are resolved with TfL’s stop and station search, then docking-station names. Distances are straight lines; CyclePulse doesn’t estimate ride times
            because it has no verified routing service.
          </p>
        </form>

        {run ? (
          <AgentAnswer run={run} onShowOnMap={showOnMap} />
        ) : (
          <p className="text-caption text-n-500">Plans also appear in the Agent conversation, so you can follow up there (“show alternatives”, “why this station?”).</p>
        )}
      </div>

      <div ref={mapRef} className="h-[60dvh] min-h-80 overflow-hidden rounded-2xl ring-1 ring-n-200 lg:sticky lg:top-6 lg:h-[calc(100dvh-10rem)]">
        <ContextMap run={run ?? null} focus={focus} />
      </div>
    </div>
  );
}
