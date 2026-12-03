# Agent architecture

CyclePulse Agent turns a short request ("find me a bike near Waterloo", "cycle to London Bridge") into a sequence of real tool calls against live TfL data, then renders the result as structured cards. **It is rules-based. No language model is connected**, and the interface says so wherever the agent appears.

## Pipeline

```mermaid
flowchart LR
  A["Request<br/>text or structured intent"] --> B["Intent<br/>lib/agent/intent.ts"]
  B --> C["Plan<br/>planFor() in lib/agent/engine.ts"]
  C --> D["Tool steps<br/>lib/agent/tools.ts"]
  D --> E["Validation<br/>zod input schemas"]
  E --> F["Recommendation<br/>lib/recommend/engine.ts"]
  F --> G["Response blocks<br/>components/agent/blocks.tsx"]
```

| Stage | What happens | Where |
|---|---|---|
| Intent | Ordered regular-expression rules classify the text into one of 11 intent kinds and extract places, e-bike and "plenty" flags. The matched rule id is recorded. Structured callers (Journey planner, Commutes) skip this stage and pass an intent with `rule: "structured"`. | `classifyIntent()` |
| Plan | Each intent maps to either direct blocks (help, clarifications) or an ordered list of tool steps plus a `compose` function. Plans that need context the agent doesn't have (an explanation with nothing to explain, a commute with none saved) return a clarification instead of guessing. | `planFor()` |
| Tools | Steps run in order. Each step's input is built from the shared scope and parsed with the tool's zod schema **before** the tool runs. Fetch tools may retry (400 ms × attempt backoff). Optional steps may fail without failing the run. | `executeRun()` |
| Recommendation | Ranking tools call the Journey Confidence Engine. See [RECOMMENDATION_ENGINE.md](RECOMMENDATION_ENGINE.md). | `rankStations()` |
| Response | `compose(scope)` turns tool outputs into typed `ResponseBlock`s (recommendations, journey, station, explanation, history, suggestions, clarify, error). Blocks are rendered by one component per type. | `blocks.tsx` |

## Run lifecycle

A run moves through: **planning → fetching / analysing → completed | failed | cancelled**. While a step runs, the run status reflects that step's tool kind (`fetch` → Fetching, `analyse` / `local` → Analysing). **Stale** is derived for display: a completed run whose TfL data is over 5 minutes old is shown as stale, with a "Run again with fresh data" action. **Idle** is the state before any request.

Every step record holds the tool name, title, status, start and end times, attempt count, and either a one-line summary of the real output or the error message. Nothing in the activity log is synthetic: no step is shown unless a tool ran, and the summaries describe actual outputs ("26 candidates within 800 m; top: Waterloo Station 1 (96)").

### Cancellation, retries and degradation

- **Cancel**: an `AbortController` per run. Sending a new request cancels the previous one. Fetches, geolocation and backoff waits all honour the signal; a cancelled run stops at the current step and says so.
- **Retries**: `live.fetch_stations` and `history.stats` retry once on retryable errors. `ToolError(message, retryable=false)` marks user-facing failures (unknown place, denied location) that are not retried.
- **Degradation**: if TfL place search fails, `location.resolve` falls back to matching docking-station names and labels the result as such. Historical context on a station card and live counts on the frequently-empty table are optional steps; if they fail the answer is still shown, without them.
- **Failure**: a failed required step ends the run with an error block. If TfL is unavailable, no counts are shown; nothing is estimated in their place.

## Memory

| Kind | Scope | Contents |
|---|---|---|
| Session memory | In memory, one tab | The last recommendation (purpose, origin, ranked items, fetch time, journey destination). Used by "why this one?" and "show alternatives". Cleared by **New session** or reload. |
| Conversation and runs | In memory, one tab | All messages and run records; shown on Agent and System activity. |
| Preferences | `localStorage` (`cp-prefs`) | E-bike default, search radius, score weights. Validated with zod on read. |
| Saved commutes | `localStorage` (`cp-commutes`) | Up to 10 named place pairs with coordinates. Journeys from the device location can't be saved. |

Nothing is sent to a CyclePulse server except place names for TfL place search.

## Environment injection

Tools never touch `fetch`, `navigator` or `localStorage` directly. They receive an `AgentEnv`:

```ts
interface AgentEnv {
  loadStations(opts: { fresh: boolean; signal: AbortSignal }): Promise<CompactNetwork>;
  geolocate(signal: AbortSignal): Promise<{ lat: number; lon: number; accuracy: number }>;
  searchPlaces(query: string, signal: AbortSignal): Promise<PlaceMatch[]>;
  loadHistory(signal: AbortSignal): Promise<HistorySummary>;
  commutes(): Commute[];
  preferences(): Preferences;
  now(): number;
}
```

The browser implementation lives in `components/agent/agent-provider.tsx`. Tests pass a fake environment, so the whole workflow (including retries, cancellation and denied location) is covered by `lib/agent/agent.test.ts` without network or browser.

## Adding a language model later

The intent stage is the seam. A model adapter would produce the same `Intent` object (validated by `intentSchema`) or propose tool calls whose inputs are still validated by each tool's schema. Until such an adapter exists and is configured, the UI must keep stating "Rules-based · no LLM". Model output must never be presented as tool results, and tool results must remain the only source of availability, locations and distances.

## Workspaces using the agent

| Route | How it uses the agent |
|---|---|
| `/` | Conversation, context map with the answer overlaid, live activity |
| `/journey` | Structured `plan_journey` intents from a form; same tools and log |
| `/commutes` | Structured `commute` intents for a saved commute (stored coordinates, no geocoding) |
| `/activity` | Every run and step in this session, filterable by status, with retry |
| `/settings` | Preferences and weights the tools read through `AgentEnv` |
