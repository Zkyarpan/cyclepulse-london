"use client";

import {
  AiChat02Icon,
  ArrowUp02Icon,
  Bicycle01Icon,
  Cancel01Icon,
  MapsIcon,
  Route01Icon,
  SidebarRight01Icon,
  SquareParkingIcon,
  StopIcon,
  Analytics01Icon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

import { BrandMark } from "@/components/brand/brand-logo";
import { Icon } from "@/components/ui/icon";
import type { Run } from "@/lib/agent/types";
import { formatInt, formatLondonTime } from "@/lib/format";
import { useUiSetting } from "@/lib/prefs/ui-settings";
import type { CompactNetwork } from "@/lib/tfl/compact";
import { loadStations } from "@/lib/tfl/station-store";
import { cn } from "@/lib/utils";

import { RunHeader, StepList, effectiveStatus, StatusPill } from "./activity-log";
import { useAgent } from "./agent-provider";
import { Block, type BlockActions } from "./blocks";
import { ContextMap, type MapFocus } from "./context-map";
import { useNow } from "@/components/live/live-status";

const MIN_CONTEXT = 320;
const MAX_CONTEXT = 760;

/**
 * The primary workspace: conversation in the centre, live context (map and the
 * real execution log) on the right. The context panel is resizable and
 * collapsible on desktop and becomes a full-screen sheet on mobile.
 */
export function AgentWorkspace() {
  const agent = useAgent();
  const [contextOpen, setContextOpen] = useUiSetting("cp-context-open", true);
  const [contextWidth, setContextWidth] = useUiSetting("cp-context-w", 440);
  const [mobileMap, setMobileMap] = useState(false);
  const [mapFocus, setMapFocus] = useState<MapFocus | null>(null);
  const nonce = useRef(0);

  const focusedRun = agent.focusRunId ? (agent.runs[agent.focusRunId] ?? null) : null;

  const showOnMap = useCallback(
    (runId: string, stationId?: string) => {
      agent.focus(runId);
      setMapFocus({ runId, stationId, nonce: ++nonce.current });
      if (window.matchMedia("(max-width: 1023px)").matches) setMobileMap(true);
      else setContextOpen(true);
    },
    [agent, setContextOpen],
  );

  return (
    <div className="flex h-[calc(100dvh-var(--cp-tabbar-h)-var(--cp-safe-bottom))] md:h-dvh">
      <Conversation onShowOnMap={showOnMap} contextOpen={contextOpen} onToggleContext={() => setContextOpen(!contextOpen)} onOpenMobileMap={() => setMobileMap(true)} />

      {/* Desktop context panel */}
      {contextOpen && (
        <>
          <ResizeHandle width={contextWidth} onResize={setContextWidth} />
          <aside aria-label="Context" className="hidden shrink-0 flex-col border-l border-n-200 bg-n-0 lg:flex" style={{ width: contextWidth }}>
            <ContextPanel run={focusedRun} focus={mapFocus} onClose={() => setContextOpen(false)} />
          </aside>
        </>
      )}

      {/* Mobile / tablet context sheet */}
      <AnimatePresence>
        {mobileMap && (
          <motion.div
            key="map-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Map and activity"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 34, stiffness: 320 }}
            className="pt-safe fixed inset-0 z-50 flex flex-col bg-n-0 lg:hidden"
          >
            <ContextPanel run={focusedRun} focus={mapFocus} onClose={() => setMobileMap(false)} mobile />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ResizeHandle({ width, onResize }: { width: number; onResize: (w: number) => void }) {
  const start = useRef<{ x: number; w: number } | null>(null);
  const clamp = (w: number) => Math.round(Math.min(Math.min(MAX_CONTEXT, window.innerWidth * 0.6), Math.max(MIN_CONTEXT, w)));
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize context panel"
      aria-valuenow={width}
      aria-valuemin={MIN_CONTEXT}
      aria-valuemax={MAX_CONTEXT}
      tabIndex={0}
      onPointerDown={(e: ReactPointerEvent) => {
        start.current = { x: e.clientX, w: width };
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => start.current && onResize(clamp(start.current.w + (start.current.x - e.clientX)))}
      onPointerUp={() => (start.current = null)}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") onResize(clamp(width + 24));
        if (e.key === "ArrowRight") onResize(clamp(width - 24));
      }}
      className="group relative hidden w-1.5 shrink-0 cursor-col-resize touch-none lg:block"
    >
      <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-transparent transition-colors group-hover:bg-green group-focus-visible:bg-green" />
    </div>
  );
}

function ContextPanel({ run, focus, onClose, mobile = false }: { run: Run | null; focus: MapFocus | null; onClose: () => void; mobile?: boolean }) {
  const now = useNow(15_000);
  return (
    <>
      <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-n-200 px-4">
        <div className="min-w-0">
          <p className="text-ui font-semibold text-ink">Context</p>
          <p className="truncate text-caption text-n-500">{run ? `For “${run.request}”` : "Live network · ask something to see it here"}</p>
        </div>
        <button type="button" onClick={onClose} className="grid size-9 place-items-center rounded-lg text-n-600 hover:bg-n-100 hover:text-ink">
          <Icon icon={mobile ? Cancel01Icon : SidebarRight01Icon} className="size-5" label={mobile ? "Close map" : "Hide context panel"} />
        </button>
      </div>
      <div className={cn("min-h-0", mobile ? "flex-1" : "h-[52%] shrink-0")}>
        <ContextMap run={run} focus={focus} />
      </div>
      <section aria-label="Execution activity" className={cn("overflow-y-auto border-t border-n-200 px-4 py-3", mobile ? "max-h-[38%]" : "min-h-0 flex-1")}>
        <div className="mb-2 flex items-center justify-between">
          <p className="eyebrow text-n-500">Activity</p>
          {run && <StatusPill status={effectiveStatus(run, now)} />}
        </div>
        {run ? <StepList steps={run.steps} /> : <p className="text-caption text-n-500">Each request’s real tool calls appear here as they run.</p>}
      </section>
    </>
  );
}

// ── Conversation ────────────────────────────────────────────────────────────

function Conversation({
  onShowOnMap,
  contextOpen,
  onToggleContext,
  onOpenMobileMap,
}: {
  onShowOnMap: (runId: string, stationId?: string) => void;
  contextOpen: boolean;
  onToggleContext: () => void;
  onOpenMobileMap: () => void;
}) {
  const agent = useAgent();
  const scroller = useRef<HTMLDivElement>(null);
  const empty = agent.messages.length === 0;
  const lastRun = agent.messages.length ? agent.runs[(agent.messages.at(-1) as { runId?: string }).runId ?? ""] : undefined;

  // Keep the newest answer in view as it streams in.
  useEffect(() => {
    const el = scroller.current;
    if (el && agent.messages.length > 0) el.scrollTo({ top: el.scrollHeight, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [agent.messages.length, lastRun?.status, lastRun?.steps.length]);

  return (
    <section aria-label="CyclePulse Agent" className="relative flex min-w-0 flex-1 flex-col">
      <header className="pt-safe shrink-0 border-b border-n-200">
        <div className="flex h-14 items-center justify-between gap-3 px-4 md:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <BrandMark size={24} decorative className="md:hidden" />
          <h1 className="text-ui font-semibold text-ink">CyclePulse Agent</h1>
          <span className="hidden rounded-full bg-n-100 px-2 py-0.5 text-micro tracking-normal text-n-600 sm:inline">Rules-based · no LLM</span>
        </div>
        <div className="flex items-center gap-1">
          {!empty && (
            <button type="button" onClick={agent.clear} className="rounded-lg px-2.5 py-1.5 text-caption font-semibold text-n-600 hover:bg-n-100 hover:text-ink">
              New session
            </button>
          )}
          <button type="button" onClick={onOpenMobileMap} className="grid size-9 place-items-center rounded-lg text-n-600 hover:bg-n-100 hover:text-ink lg:hidden">
            <Icon icon={MapsIcon} className="size-5" label="Show map and activity" />
          </button>
          <button type="button" onClick={onToggleContext} aria-pressed={contextOpen} className="hidden size-9 place-items-center rounded-lg text-n-600 hover:bg-n-100 hover:text-ink lg:grid">
            <Icon icon={SidebarRight01Icon} className="size-5" label={contextOpen ? "Hide context panel" : "Show context panel"} />
          </button>
        </div>
        </div>
      </header>

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-4 pt-6 pb-36 md:px-6 md:pb-40">
          {empty ? <Welcome onPick={(p) => agent.send(p)} /> : <Thread onShowOnMap={onShowOnMap} />}
        </div>
      </div>

      <Composer />
    </section>
  );
}

const QUICK: { label: string; prompt: string; icon: IconSvgElement }[] = [
  { label: "Find a bike near me", prompt: "Find me a bicycle nearby", icon: Bicycle01Icon },
  { label: "Where can I return my bike?", prompt: "Where can I return my bicycle?", icon: SquareParkingIcon },
  { label: "Cycle to London Bridge", prompt: "I want to cycle to London Bridge", icon: Route01Icon },
  { label: "Stations that often run out", prompt: "Which stations frequently run out of bikes?", icon: Analytics01Icon },
];

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "numeric", hour12: false }).format(new Date()));
  return h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function Welcome({ onPick }: { onPick: (prompt: string) => void }) {
  const [network, setNetwork] = useState<CompactNetwork | null | "error">(null);
  const now = useNow(60_000);
  useEffect(() => {
    let cancelled = false;
    loadStations()
      .then((n) => !cancelled && setNetwork(n))
      .catch(() => !cancelled && setNetwork("error"));
    return () => {
      cancelled = true;
    };
  }, []);
  const stats = useMemo(() => {
    if (!network || network === "error") return null;
    const open = network.stations.filter((s) => s.operational);
    return {
      stations: open.length,
      bikes: open.reduce((n, s) => n + s.bikes, 0),
      ebikes: open.reduce((n, s) => n + (s.eBikes ?? 0), 0),
      docks: open.reduce((n, s) => n + s.emptyDocks, 0),
      empty: open.filter((s) => s.bikes === 0).length,
    };
  }, [network]);

  return (
    <div className="flex flex-col gap-8 pt-4 md:pt-10">
      <div>
        <span className="grid size-12 place-items-center rounded-2xl bg-n-0 shadow-md ring-1 ring-n-200">
          <BrandMark size={30} decorative />
        </span>
        <h2 className="mt-6 text-h2 text-ink">{now === null ? "Hello" : greeting()}. Where are you riding?</h2>
        <p className="mt-3 max-w-xl text-lead text-n-600">
          I check live TfL availability, rank pickup and return stations, keep backups ready and explain every choice.
        </p>
      </div>

      <div className="rounded-2xl bg-n-0 p-4 ring-1 ring-n-200" aria-live="polite">
        <p className="eyebrow text-n-500">Network right now</p>
        {stats && network && network !== "error" ? (
          <>
            <dl className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                ["bikes docked", stats.bikes],
                ["e-bikes", stats.ebikes],
                ["free docks", stats.docks],
                ["stations with no bikes", stats.empty],
              ].map(([label, value]) => (
                <div key={label as string} className="flex flex-col">
                  <dt className="mt-1 text-caption text-n-600">{label}</dt>
                  <dd className="num order-first text-stat text-ink">{formatInt(value as number)}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-caption text-n-500">
              {formatInt(stats.stations)} stations in service · TfL data fetched {formatLondonTime(network.fetchedAt)}
            </p>
          </>
        ) : network === "error" ? (
          <p className="mt-2 text-caption text-out-ink">Live availability couldn’t be loaded from TfL. I won’t guess numbers; try again shortly.</p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4" aria-busy="true">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="h-12 rounded-lg bg-n-100 motion-safe:animate-skeleton" />
            ))}
          </div>
        )}
      </div>

      <div>
        <p className="eyebrow mb-3 text-n-500">Try</p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {QUICK.map((q) => (
            <li key={q.prompt}>
              <button
                type="button"
                onClick={() => onPick(q.prompt)}
                className="flex w-full items-center gap-3 rounded-xl bg-n-0 px-3.5 py-3 text-left ring-1 ring-n-200 transition-colors hover:ring-forest"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-green-wash text-green-ink">
                  <Icon icon={q.icon} className="size-[18px]" />
                </span>
                <span className="text-ui font-semibold text-ink">{q.label}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-caption text-n-500">
          I follow fixed rules rather than a language model, so short requests work best, for example “e-bike near Hyde Park” or “from Waterloo to King’s Cross”. Location
          is used only when you ask for something near you.
        </p>
        <p className="mt-3 text-caption text-n-500 md:hidden">
          <Link href="/intelligence#credits" className="underline underline-offset-2">
            Powered by TfL Open Data
          </Link>
          . Not affiliated with TfL.
        </p>
      </div>
    </div>
  );
}

function Thread({ onShowOnMap }: { onShowOnMap: (runId: string, stationId?: string) => void }) {
  const agent = useAgent();
  return (
    <ol className="flex flex-col gap-6" aria-label="Conversation">
      {agent.messages.map((m) =>
        m.role === "user" ? (
          <li key={m.id} className="flex justify-end">
            <p className="max-w-[85%] rounded-2xl rounded-br-md bg-forest px-4 py-2.5 text-ui text-on-accent">{m.text}</p>
          </li>
        ) : (
          <li key={m.id}>
            <AgentAnswer run={agent.runs[m.runId]} onShowOnMap={onShowOnMap} />
          </li>
        ),
      )}
    </ol>
  );
}

export function AgentAnswer({ run, onShowOnMap }: { run: Run | undefined; onShowOnMap: (runId: string, stationId?: string) => void }) {
  const agent = useAgent();
  const [showSteps, setShowSteps] = useState(false);
  if (!run) return null;
  const busy = run.status === "planning" || run.status === "fetching" || run.status === "analysing";
  const actions: BlockActions = {
    send: (p) => agent.send(p),
    retry: () => agent.retry(run.id),
    showOnMap: (stationId) => onShowOnMap(run.id, stationId),
  };
  const elapsed = run.endedAt ? ((run.endedAt - run.startedAt) / 1000).toFixed(1) : null;

  return (
    <article className="flex gap-3" aria-busy={busy}>
      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-n-0 ring-1 ring-n-200">
        <BrandMark size={20} decorative />
      </span>
      <div className="min-w-0 flex-1 space-y-3">
        {(busy || run.steps.length > 0) && (
          <div className="rounded-xl bg-n-50 px-3 py-2 ring-1 ring-n-150">
            {busy ? (
              <>
                <RunHeader run={run} />
                <StepList steps={run.steps} className="mt-2" />
              </>
            ) : (
              <>
                <button type="button" aria-expanded={showSteps} onClick={() => setShowSteps((v) => !v)} className="flex w-full items-center justify-between gap-2 text-left text-caption text-n-600">
                  <span>
                    {run.status === "cancelled" ? "Cancelled" : run.status === "failed" ? "Stopped" : "Done"} · {run.steps.length} tool call{run.steps.length === 1 ? "" : "s"}
                    {elapsed && ` · ${elapsed} s`} · intent <code className="num text-micro tracking-normal">{run.intent.kind}</code>
                  </span>
                  <span className="font-semibold text-ink">{showSteps ? "Hide" : "Show"} steps</span>
                </button>
                {showSteps && <StepList steps={run.steps} className="mt-2" />}
              </>
            )}
          </div>
        )}
        {run.status === "cancelled" && <p className="text-caption text-n-600">Cancelled. Nothing else ran after that point.</p>}
        {run.blocks.map((b, i) => (
          <Block key={i} block={b} actions={actions} />
        ))}
      </div>
    </article>
  );
}

function Composer() {
  const agent = useAgent();
  const [text, setText] = useState("");
  const busy = agent.activeRunId !== null;
  const ref = useRef<HTMLTextAreaElement>(null);

  const submit = () => {
    const t = text.trim();
    if (!t || busy) return;
    agent.send(t);
    setText("");
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 px-3 pb-3 md:px-6 md:pb-5">
      <div className="pointer-events-auto mx-auto w-full max-w-3xl">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="flex items-end gap-2 rounded-2xl bg-n-0 p-2 shadow-float ring-1 ring-n-200 focus-within:ring-2 focus-within:ring-green/60"
        >
          <span className="hidden pb-2 pl-2 text-n-400 sm:block">
            <Icon icon={AiChat02Icon} className="size-5" />
          </span>
          <label className="sr-only" htmlFor="agent-input">
            Ask CyclePulse Agent
          </label>
          <textarea
            ref={ref}
            id="agent-input"
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            maxLength={200}
            placeholder="Ask for a bike, a dock, or a ride somewhere…"
            className="max-h-32 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-body text-ink placeholder:text-n-500 focus:outline-none"
          />
          {busy ? (
            <button type="button" onClick={agent.cancel} className="grid size-10 shrink-0 place-items-center rounded-xl bg-n-100 text-ink hover:bg-n-150">
              <Icon icon={StopIcon} className="size-5" label="Stop" />
            </button>
          ) : (
            <button type="submit" disabled={!text.trim()} className="grid size-10 shrink-0 place-items-center rounded-xl bg-forest text-on-accent transition-opacity disabled:opacity-40">
              <Icon icon={ArrowUp02Icon} className="size-5" label="Send" />
            </button>
          )}
        </form>
        <p className="mt-1.5 hidden text-center text-micro tracking-normal text-n-500 md:block">
          <Link href="/intelligence#credits" className="underline-offset-2 hover:text-ink hover:underline">
            Powered by TfL Open Data
          </Link>
          . Distances are straight-line. Scores rank options; they aren’t probabilities.
        </p>
      </div>
    </div>
  );
}
