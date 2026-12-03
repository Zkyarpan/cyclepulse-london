"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

import { executeRun } from "@/lib/agent/engine";
import type { Intent } from "@/lib/agent/intent";
import type { AgentEnv, AgentMemory, Run } from "@/lib/agent/types";
import type { HistorySummary } from "@/lib/historical/summary";
import { getCommutes, getPreferences } from "@/lib/prefs/storage";
import type { PlaceMatch } from "@/lib/tfl/places-parse";
import { loadStations } from "@/lib/tfl/station-store";

export type Message = { id: string; role: "user"; text: string } | { id: string; role: "agent"; runId: string };

interface AgentState {
  messages: Message[];
  runs: Record<string, Run>;
  /** Run whose results the context panel shows (latest by default, or the one the user picked). */
  focusRunId: string | null;
  activeRunId: string | null;
}

interface AgentApi extends AgentState {
  send: (text: string, intent?: Intent) => string;
  cancel: () => void;
  retry: (runId: string) => void;
  focus: (runId: string) => void;
  clear: () => void;
}

const Ctx = createContext<AgentApi | null>(null);

export function useAgent() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAgent must be used inside <AgentProvider>");
  return ctx;
}

function abortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new DOMException("Cancelled", "AbortError"));
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException("Cancelled", "AbortError"));
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (v) => (signal.removeEventListener("abort", onAbort), resolve(v)),
      (e) => (signal.removeEventListener("abort", onAbort), reject(e)),
    );
  });
}

let historyPromise: Promise<HistorySummary> | null = null;

/** The real browser environment for agent tools. Location is read once per request and never leaves the device. */
const browserEnv: AgentEnv = {
  loadStations: ({ fresh, signal }) => abortable(loadStations({ fresh }), signal),
  geolocate: (signal) =>
    new Promise((resolve, reject) => {
      if (!("geolocation" in navigator)) return reject(new Error("unsupported"));
      const onAbort = () => reject(new DOMException("Cancelled", "AbortError"));
      signal.addEventListener("abort", onAbort, { once: true });
      navigator.geolocation.getCurrentPosition(
        (p) => {
          signal.removeEventListener("abort", onAbort);
          resolve({ lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy });
        },
        (err) => {
          signal.removeEventListener("abort", onAbort);
          reject(new Error(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable"));
        },
        { enableHighAccuracy: true, timeout: 12_000, maximumAge: 30_000 },
      );
    }),
  searchPlaces: async (query, signal) => {
    const res = await fetch(`/api/places?q=${encodeURIComponent(query)}`, { signal });
    if (!res.ok) throw new Error(`places ${res.status}`);
    return ((await res.json()) as { places: PlaceMatch[] }).places;
  },
  loadHistory: (signal) => {
    historyPromise ??= fetch("/api/history").then((r) => {
      if (!r.ok) throw new Error(`history ${r.status}`);
      return r.json() as Promise<HistorySummary>;
    });
    historyPromise.catch(() => (historyPromise = null));
    return abortable(historyPromise, signal);
  },
  commutes: getCommutes,
  preferences: getPreferences,
  now: () => Date.now(),
};

/**
 * Session state for CyclePulse Agent: conversation, runs and short-term memory.
 * Lives in the app shell, so it survives navigation between workspaces. Nothing
 * is persisted or sent anywhere: closing the tab ends the session.
 */
export function AgentProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AgentState>({ messages: [], runs: {}, focusRunId: null, activeRunId: null });
  const memory = useRef<AgentMemory>({});
  const controller = useRef<AbortController | null>(null);
  const counter = useRef(0);

  const send = useCallback((text: string, intent?: Intent) => {
    controller.current?.abort();
    const ac = new AbortController();
    controller.current = ac;
    const n = ++counter.current;
    const runId = `run-${Date.now().toString(36)}-${n}`;
    setState((s) => ({
      ...s,
      messages: [...s.messages, { id: `u-${runId}`, role: "user", text }, { id: `a-${runId}`, role: "agent", runId }],
      activeRunId: runId,
      focusRunId: runId,
    }));
    void executeRun({
      request: text,
      intent,
      env: browserEnv,
      memory: memory.current,
      signal: ac.signal,
      id: runId,
      onUpdate: (run) => setState((s) => ({ ...s, runs: { ...s.runs, [run.id]: run } })),
    }).then(({ run, memory: next }) => {
      memory.current = next;
      setState((s) => ({ ...s, runs: { ...s.runs, [run.id]: run }, activeRunId: s.activeRunId === run.id ? null : s.activeRunId }));
    });
    return runId;
  }, []);

  const cancel = useCallback(() => controller.current?.abort(), []);
  const focus = useCallback((runId: string) => setState((s) => ({ ...s, focusRunId: runId })), []);
  const retry = useCallback(
    (runId: string) => {
      const run = state.runs[runId];
      if (run) send(run.request, run.intent.rule === "structured" ? run.intent : undefined);
    },
    [state.runs, send],
  );
  const clear = useCallback(() => {
    controller.current?.abort();
    memory.current = {};
    setState({ messages: [], runs: {}, focusRunId: null, activeRunId: null });
  }, []);

  const value = useMemo(() => ({ ...state, send, cancel, retry, focus, clear }), [state, send, cancel, retry, focus, clear]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
