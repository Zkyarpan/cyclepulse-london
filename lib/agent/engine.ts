/**
 * Workflow engine: request → intent → plan → tool execution (validated) →
 * response blocks. Every step that appears in the activity log is a tool call
 * that really ran, with its real outcome. See AGENT_ARCHITECTURE.md.
 */
import type { HistorySummary } from "@/lib/historical/summary";
import type { RankResult, ScoredStation } from "@/lib/recommend/engine";
import type { CompactNetwork, CompactStation } from "@/lib/tfl/compact";

import { classifyIntent, type Intent } from "./intent";
import { TOOLS, ToolError, type Tool } from "./tools";
import type { AgentEnv, AgentMemory, Commute, JourneyLeg, Place, ResponseBlock, Run, StepRecord, Suggestion } from "./types";

interface Scope {
  network?: CompactNetwork;
  origin?: Place;
  destination?: Place;
  pickups?: RankResult;
  docks?: RankResult;
  backups?: CompactStation[];
  legs?: JourneyLeg[];
  history?: HistorySummary;
  matches?: CompactStation[];
  explained?: ScoredStation;
}

interface PlanStep {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- each step pairs one tool with its own input/output types
  tool: Tool<any, any>;
  input(scope: Scope): unknown;
  save(scope: Scope, output: unknown): void;
  /** Optional steps degrade gracefully: on failure the run continues without them. */
  optional?: boolean;
  title?: string;
}

type Plan =
  | { kind: "direct"; blocks: ResponseBlock[] }
  | {
      kind: "steps";
      /** Values already known before any tool runs (e.g. the previous origin, for alternatives). */
      seed?: Scope;
      steps: PlanStep[];
      compose(scope: Scope): ResponseBlock[];
      remember?(scope: Scope): AgentMemory["last"];
    };

export const STARTER_SUGGESTIONS: Suggestion[] = [
  { label: "Find a bike near me", prompt: "Find me a bicycle nearby" },
  { label: "Cycle to London Bridge", prompt: "I want to cycle to London Bridge" },
  { label: "Where can I return my bike?", prompt: "Where can I return my bicycle?" },
  { label: "Stations that often run out", prompt: "Which stations frequently run out of bikes?" },
];

function followUps(purpose: "pickup" | "return" | "journey"): Suggestion[] {
  const common = [{ label: "Why this one?", prompt: "Why is this station recommended?" }, { label: "Show alternatives", prompt: "Show me alternative stations" }];
  if (purpose === "pickup") return [...common, { label: "Somewhere with more bikes", prompt: "Find a station with more available bikes" }, { label: "Where do I return it?", prompt: "Where can I return my bicycle?" }];
  if (purpose === "return") return [...common, { label: "Find a bike instead", prompt: "Find me a bicycle nearby" }];
  return [...common, { label: "Historical patterns", prompt: "Show historical availability patterns" }];
}

// ── Step builders ───────────────────────────────────────────────────────────

const fetchStep = (fresh = false): PlanStep => ({
  tool: TOOLS.fetchStations,
  input: () => ({ fresh }),
  save: (s, o) => (s.network = o as CompactNetwork),
});

const resolveStep = (ref: NonNullable<Intent["near"]>, role: "origin" | "destination"): PlanStep => ({
  tool: TOOLS.resolveLocation,
  title: role === "origin" ? "Resolve starting point" : "Resolve destination",
  input: (s) => ({ ref, role, network: s.network }),
  save: (s, o) => (role === "origin" ? (s.origin = o as Place) : (s.destination = o as Place)),
});

const rankStep = (purpose: "pickup" | "return", intent: Pick<Intent, "ebike" | "plenty">, at: "origin" | "destination", exclude: string[] = []): PlanStep => ({
  tool: purpose === "pickup" ? TOOLS.findBikes : TOOLS.findDocks,
  input: (s) => ({ purpose, origin: s[at], network: s.network, ebike: intent.ebike, plenty: intent.plenty, exclude }),
  save: (s, o) => (purpose === "pickup" ? (s.pickups = o as RankResult) : (s.docks = o as RankResult)),
});

const backupStep = (purpose: "pickup" | "return"): PlanStep => ({
  tool: TOOLS.identifyBackups,
  input: (s) => ({ primary: (purpose === "pickup" ? s.pickups : s.docks)?.items[0], network: s.network, purpose }),
  save: (s, o) => (s.backups = o as CompactStation[]),
  optional: true,
});

function journeyPlan(intentLike: Pick<Intent, "ebike" | "plenty">, resolve: PlanStep[]): Plan {
  return {
    kind: "steps",
    steps: [
      fetchStep(),
      ...resolve,
      rankStep("pickup", intentLike, "origin"),
      rankStep("return", { ebike: false, plenty: false }, "destination"),
      {
        tool: TOOLS.generateJourney,
        input: (s) => ({ origin: s.origin, destination: s.destination, pickup: s.pickups?.items[0], dropoff: s.docks?.items[0] }),
        save: (s, o) => (s.legs = o as JourneyLeg[]),
      },
    ],
    compose: (s) => [
      {
        type: "journey",
        origin: s.origin!,
        destination: s.destination!,
        pickup: s.pickups!.items[0],
        dropoff: s.docks!.items[0],
        pickupAlternatives: s.pickups!.items.slice(1, 4),
        dropoffAlternatives: s.docks!.items.slice(1, 4),
        legs: s.legs!,
        fetchedAt: s.network!.fetchedAt,
      },
      { type: "suggestions", items: followUps("journey") },
    ],
    remember: (s) => ({
      purpose: "pickup",
      ebike: intentLike.ebike,
      origin: s.origin!,
      items: s.pickups!.items,
      fetchedAt: s.network!.fetchedAt,
      destination: { place: s.destination!, items: s.docks!.items },
    }),
  };
}

// ── Planner ─────────────────────────────────────────────────────────────────

export function planFor(intent: Intent, memory: AgentMemory, env: AgentEnv): Plan {
  const prefs = env.preferences();
  switch (intent.kind) {
    case "help":
      return {
        kind: "direct",
        blocks: [
          {
            type: "text",
            text: "I find bikes and free docks, plan pickup-and-return journeys, compare alternatives and explain my choices, using live TfL data. I can also show patterns from a May 2022 historical sample. I run on fixed rules, not a language model, so short, direct requests work best.",
          },
          { type: "suggestions", items: STARTER_SUGGESTIONS },
        ],
      };

    case "unknown":
      return {
        kind: "direct",
        blocks: [
          {
            type: "clarify",
            message: "I didn’t catch what you need. I can find bikes or docks, plan a ride to a place, or show historical patterns. Try one of these:",
            options: STARTER_SUGGESTIONS,
          },
        ],
      };

    case "find_bike":
    case "find_dock": {
      const purpose = intent.kind === "find_bike" ? "pickup" : "return";
      const flags = { ebike: intent.ebike || (purpose === "pickup" && prefs.ebike), plenty: intent.plenty };
      return {
        kind: "steps",
        steps: [fetchStep(), resolveStep(intent.near ?? { kind: "device" }, "origin"), rankStep(purpose, flags, "origin"), backupStep(purpose)],
        compose: (s) => [
          { type: "recommendations", purpose, ebike: purpose === "pickup" && flags.ebike, origin: s.origin!, result: purpose === "pickup" ? s.pickups! : s.docks!, fetchedAt: s.network!.fetchedAt },
          { type: "suggestions", items: followUps(purpose) },
        ],
        remember: (s) => ({ purpose, ebike: flags.ebike, origin: s.origin!, items: (purpose === "pickup" ? s.pickups! : s.docks!).items, fetchedAt: s.network!.fetchedAt }),
      };
    }

    case "plan_journey":
      return journeyPlan(
        { ebike: intent.ebike || prefs.ebike, plenty: false },
        [resolveStep(intent.near ?? { kind: "device" }, "origin"), resolveStep(intent.to!, "destination")],
      );

    case "commute": {
      const commutes = env.commutes();
      if (commutes.length === 0) {
        return {
          kind: "direct",
          blocks: [
            {
              type: "clarify",
              message: "You haven’t saved a commute yet. Plan a journey, then save it from the journey card. Commutes are stored only in this browser.",
              options: [{ label: "Plan a journey to London Bridge", prompt: "I want to cycle to London Bridge" }],
            },
          ],
        };
      }
      const c: Commute = commutes.find((x) => x.id === intent.commute) ?? commutes[0];
      // Saved places already carry coordinates, so nothing is re-geocoded.
      const plan = journeyPlan({ ebike: prefs.ebike, plenty: false }, []);
      if (plan.kind !== "steps") return plan;
      return {
        ...plan,
        seed: { origin: { ...c.from, source: "saved" }, destination: { ...c.to, source: "saved" } },
        compose: (s) => [{ type: "text", text: `Your saved commute “${c.name}”: ${c.from.label} → ${c.to.label}. Counts are live from TfL.` }, ...plan.compose(s)],
      };
    }

    case "alternatives": {
      const last = memory.last;
      if (!last) {
        return {
          kind: "direct",
          blocks: [{ type: "clarify", message: "Alternatives to what? Ask me to find a bike or a dock first, then I can show other options.", options: STARTER_SUGGESTIONS.slice(0, 3) }],
        };
      }
      const exclude = [last.items[0].station.id];
      return {
        kind: "steps",
        seed: { origin: last.origin },
        steps: [fetchStep(true), rankStep(last.purpose, { ebike: last.ebike, plenty: false }, "origin", exclude)],
        compose: (s) => {
          const result = last.purpose === "pickup" ? s.pickups! : s.docks!;
          return [
            { type: "text", text: `Other options near ${last.origin.source === "device" ? "your location" : last.origin.label}, leaving out ${last.items[0].station.name}. Counts were re-fetched just now.` },
            { type: "recommendations", purpose: last.purpose, ebike: last.ebike, origin: last.origin, result, fetchedAt: s.network!.fetchedAt },
            { type: "suggestions", items: followUps(last.purpose) },
          ];
        },
        remember: (s) => ({ ...last, items: (last.purpose === "pickup" ? s.pickups! : s.docks!).items, fetchedAt: s.network!.fetchedAt }),
      };
    }

    case "explain": {
      const last = memory.last;
      if (!last) {
        return {
          kind: "direct",
          blocks: [{ type: "clarify", message: "There’s nothing to explain yet. Ask me to find a bike, a dock or a journey first.", options: STARTER_SUGGESTIONS.slice(0, 3) }],
        };
      }
      return {
        kind: "steps",
        steps: [{ tool: TOOLS.explainRecommendation, input: () => ({ index: 0 }), save: (s, o) => (s.explained = o as ScoredStation) }],
        compose: (s) => [
          { type: "explanation", purpose: last.purpose, item: s.explained!, weights: prefs.weights, fetchedAt: last.fetchedAt },
          { type: "suggestions", items: [{ label: "Show alternatives", prompt: "Show me alternative stations" }] },
        ],
      };
    }

    case "station_status":
      return {
        kind: "steps",
        steps: [
          fetchStep(),
          { tool: TOOLS.searchStations, input: (s) => ({ query: intent.station, network: s.network }), save: (s, o) => (s.matches = o as CompactStation[]) },
          { tool: TOOLS.historicalStats, input: () => ({ view: "patterns" }), save: (s, o) => (s.history = o as HistorySummary), optional: true },
        ],
        compose: (s) => {
          const station = s.matches![0];
          const h = s.history?.stations[station.id];
          return [
            { type: "station", station, fetchedAt: s.network!.fetchedAt, history: h ? { emptyRatePercent: h[0], avgBikes: h[1], sampleCount: h[2] } : null },
            { type: "suggestions", items: [{ label: `Bikes near ${station.name}`, prompt: `Find a bike near ${station.name}` }, { label: `Docks near ${station.name}`, prompt: `Free docks near ${station.name}` }] },
          ];
        },
      };

    case "history_patterns":
    case "history_empty": {
      const view = intent.kind === "history_patterns" ? "patterns" : "frequently_empty";
      return {
        kind: "steps",
        steps: [
          { tool: TOOLS.historicalStats, input: () => ({ view }), save: (s, o) => (s.history = o as HistorySummary) },
          ...(view === "frequently_empty" ? [{ ...fetchStep(), optional: true }] : []),
        ],
        compose: (s) => {
          const byId = s.network ? new Map(s.network.stations.map((st) => [st.id, st])) : null;
          const live = byId && s.history ? Object.fromEntries(s.history.frequentlyEmpty.map((f) => [f.id, byId.get(f.id) ?? null])) : null;
          return [
            { type: "history", view, data: s.history!, live },
            { type: "suggestions", items: [view === "patterns" ? { label: "Stations that often ran out", prompt: "Which stations frequently run out of bikes?" } : { label: "Hourly patterns", prompt: "Show historical availability patterns" }, { label: "Find a bike now", prompt: "Find me a bicycle nearby" }] },
          ];
        },
      };
    }
  }
}

// ── Execution ───────────────────────────────────────────────────────────────

export interface ExecuteOptions {
  request: string;
  env: AgentEnv;
  memory: AgentMemory;
  signal: AbortSignal;
  onUpdate?: (run: Run) => void;
  id?: string;
  /** Skip classification (e.g. a structured form already produced the intent). */
  intent?: Intent;
}

function isAbort(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => (clearTimeout(t), reject(new DOMException("Cancelled", "AbortError"))), { once: true });
  });

export async function executeRun(opts: ExecuteOptions): Promise<{ run: Run; memory: AgentMemory }> {
  const { env, signal } = opts;
  const intent = opts.intent ?? classifyIntent(opts.request);
  let run: Run = {
    id: opts.id ?? `run-${env.now().toString(36)}`,
    request: opts.request,
    intent,
    status: "planning",
    steps: [],
    blocks: [],
    startedAt: env.now(),
  };
  const emit = (patch: Partial<Run>) => {
    run = { ...run, ...patch };
    opts.onUpdate?.(run);
  };
  const setStep = (i: number, patch: Partial<StepRecord>) => {
    const steps = run.steps.slice();
    steps[i] = { ...steps[i], ...patch };
    emit({ steps });
  };
  emit({});

  const plan = planFor(intent, opts.memory, env);
  if (plan.kind === "direct") {
    emit({ status: "completed", blocks: plan.blocks, endedAt: env.now() });
    return { run, memory: opts.memory };
  }

  const scope: Scope = { ...plan.seed };
  for (const step of plan.steps) {
    if (signal.aborted) {
      emit({ status: "cancelled", endedAt: env.now() });
      return { run, memory: opts.memory };
    }
    const tool = step.tool;
    const index = run.steps.length;
    emit({
      status: tool.kind === "fetch" ? "fetching" : "analysing",
      steps: [...run.steps, { id: `${run.id}-${index}`, tool: tool.name, title: step.title ?? tool.title, status: "running", startedAt: env.now(), attempts: 0 }],
    });

    const parsed = tool.input.safeParse(step.input(scope));
    if (!parsed.success) {
      const detail = parsed.error.issues[0]?.message ?? "invalid input";
      setStep(index, { status: "failed", endedAt: env.now(), error: `Invalid input: ${detail}` });
      if (step.optional) continue;
      emit({ status: "failed", error: "An internal step received invalid input.", blocks: [{ type: "error", message: "Something went wrong preparing that request. Please try again.", retryable: true }], endedAt: env.now() });
      return { run, memory: opts.memory };
    }

    const maxAttempts = 1 + (tool.retries ?? 0);
    for (let attempt = 1; ; attempt++) {
      setStep(index, { attempts: attempt });
      try {
        const output = await tool.run(parsed.data, { env, memory: opts.memory, signal });
        if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
        step.save(scope, output);
        setStep(index, { status: "done", endedAt: env.now(), summary: tool.summarise(output, parsed.data) });
        break;
      } catch (error) {
        if (isAbort(error) || signal.aborted) {
          setStep(index, { status: "cancelled", endedAt: env.now() });
          emit({ status: "cancelled", endedAt: env.now() });
          return { run, memory: opts.memory };
        }
        const retryable = !(error instanceof ToolError) || error.retryable;
        if (retryable && attempt < maxAttempts) {
          try {
            await sleep(400 * attempt, signal);
          } catch {
            setStep(index, { status: "cancelled", endedAt: env.now() });
            emit({ status: "cancelled", endedAt: env.now() });
            return { run, memory: opts.memory };
          }
          continue;
        }
        const message = error instanceof ToolError ? error.message : "An unexpected error stopped this step.";
        setStep(index, { status: "failed", endedAt: env.now(), error: message });
        if (step.optional) break;
        emit({ status: "failed", error: message, blocks: [{ type: "error", message, retryable }], endedAt: env.now() });
        return { run, memory: opts.memory };
      }
    }
  }

  const blocks = plan.compose(scope);
  const memory: AgentMemory = plan.remember ? { ...opts.memory, last: plan.remember(scope) } : opts.memory;
  emit({ status: "completed", blocks, fetchedAt: scope.network?.fetchedAt, endedAt: env.now() });
  return { run, memory };
}
