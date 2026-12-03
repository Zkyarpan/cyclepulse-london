# Tool registry

Every tool the agent can call, defined in `lib/agent/tools.ts`. Each tool declares a zod input schema (checked before it runs), a kind (shown as the run's Fetching or Analysing state), optional retries, and a `summarise` function that writes the activity-log line from its **actual** output.

| Tool | Kind | Retries | Input | Output | Fails when |
|---|---|---|---|---|---|
| `live.fetch_stations` | fetch | 1 | `{ fresh }` | Compact live network from `/api/stations` (TfL BikePoint via the 60 s server cache) | TfL unavailable or invalid response. No fallback data. |
| `location.resolve` | fetch | 0 | `{ ref: device \| text, role, network }` | `Place` with source `device`, `saved`, `tfl-place` or `bikepoint` | Location denied or unavailable; place not found in London |
| `stations.search` | analyse | 0 | `{ query, network }` | Up to 5 stations by name or area | No match |
| `stations.find_bikes` | analyse | 0 | `{ purpose: pickup, origin, network, ebike, plenty, exclude }` | `RankResult` (top 5 scored stations) | Engine rejects invalid weights |
| `stations.find_docks` | analyse | 0 | as above with `purpose: return` | `RankResult` | as above |
| `recommend.backups` | analyse | 0 | `{ primary, network, purpose }` | Up to 3 usable stations within 300 m of the top pick | (optional step) |
| `journey.generate` | analyse | 0 | `{ origin, destination, pickup, dropoff }` | Three straight-line legs: walk, cycle, walk | Pickup and drop-off are the same station |
| `history.stats` | fetch | 1 | `{ view: patterns \| frequently_empty }` | Historical summary from `/api/history` (May 2022 sample) | Export unavailable |
| `recommend.explain` | local | 0 | `{ index }` | A previously ranked station with its score components | Nothing ranked in this session |

## Location resolution order

1. `device`: one browser geolocation reading (12 s timeout, at most 30 s old). Never stored or sent.
2. A saved commute place with the same label.
3. TfL StopPoint search through `/api/places`. Results are limited to Greater London bounds; hubs rank first, then rail, then bus; same-name matches within 400 m are merged.
4. Docking-station name or area match (the fallback if TfL search fails or finds nothing).

The step summary states which source was used.

## Intents and their plans

| Intent | Example | Steps |
|---|---|---|
| `find_bike` | "Find me a bicycle nearby", "e-bike near Hyde Park" | fetch → resolve origin → find_bikes → backups (optional) |
| `find_dock` | "Where can I return my bicycle?" | fetch → resolve origin → find_docks → backups (optional) |
| `plan_journey` | "I want to cycle to London Bridge", "from Waterloo to King's Cross" | fetch → resolve origin → resolve destination → find_bikes → find_docks → journey.generate |
| `commute` | "Check my usual commute" | fetch → find_bikes → find_docks → journey.generate (saved coordinates, no geocoding) |
| `alternatives` | "Show me alternative stations" | fresh fetch → rank again from the previous origin, excluding the previous top pick |
| `explain` | "Why is this station recommended?" | recommend.explain |
| `station_status` | "How many bikes at Waterloo Station 3?" | fetch → stations.search → history.stats (optional) |
| `history_patterns` | "Show historical availability patterns" | history.stats |
| `history_empty` | "Which stations frequently run out of bikes?" | history.stats → fetch (optional, adds live counts) |
| `help`, `unknown` | "What can you do?", unrecognised text | none: direct answer or clarification with suggestions |

## Adding a tool

1. Define it in `lib/agent/tools.ts` with a strict zod `input` schema and a `summarise` that describes only the real output.
2. Throw `ToolError(message, retryable)` for expected failures, with a message a rider can act on.
3. Add it to `TOOLS`, use it in a plan in `lib/agent/engine.ts`, and add a block type if it produces a new kind of answer.
4. Cover success, failure and invalid input in `lib/agent/agent.test.ts`, using the fake `AgentEnv`.
