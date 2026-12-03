# Data pipeline

CyclePulse combines two independent pipelines. They are never merged into one number, and the interface always labels which one a figure comes from.

| | Live | Historical |
|---|---|---|
| Source | TfL Unified API `GET /BikePoint` | `feregrino/london-cycles` (Hugging Face) |
| Cadence | Per request, from a 60 s shared server cache | One-off batch export |
| Processing | `lib/tfl/parse.ts` (TypeScript) | Apache Spark (PySpark), run outside this repo |
| Validation | Every response, at runtime | Every export, at build/import time |
| Colour in UI | Green family (`--cp-green`) | Slate (`--cp-historical`) |

---

## 1. Live pipeline

### Fetch

`lib/tfl/client.ts`

- `GET https://api.tfl.gov.uk/BikePoint`, server-side only, with a 10 s timeout (`AbortSignal.timeout`).
- The optional `TFL_APP_KEY` is appended as `app_key`. It is never sent to the browser.
- Wrapped in `'use cache'` with the custom `live` profile from `next.config.ts`:

  | `stale` | `revalidate` | `expire` |
  |---|---|---|
  | 30 s | 60 s | 240 s |

  Because `expire` is under 5 minutes, Next.js excludes the result from prerendered HTML. Live counts are resolved at request time from this cache and are never frozen into a build.
- Failures **throw** inside the cached function. Thrown errors are not cached, so recovery is immediate once TfL responds. The public wrapper `getLiveNetwork()` converts failures into `{ ok: false }` for the UI. It uses `unstable_rethrow` so Next.js's own control-flow signals pass through.
- React `cache()` dedupes calls within a render, so several sections share one fetch.

### Validate and normalise

`lib/tfl/parse.ts`. Each BikePoint entry must have:

- a string `id` and `commonName`, finite `lat`/`lon` inside a Greater London sanity box (51.2–51.8 N, 0.6 W–0.4 E);
- non-negative integer `NbBikes`, `NbEmptyDocks` and `NbDocks`.

Invalid entries and duplicate ids are dropped and counted (`rejectedCount`). If no valid stations remain, the whole response is treated as invalid.

Normalised `Station` fields:

| Field | Source | Notes |
|---|---|---|
| `bikes` | `NbBikes` | Standard + e-bikes |
| `standardBikes`, `eBikes` | `NbStandardBikes`, `NbEBikes` | `null` when absent, never assumed zero |
| `emptyDocks` | `NbEmptyDocks` | Free docks to return a bike |
| `totalDocks` | `NbDocks` | |
| `unavailableDocks` | derived | `max(0, totalDocks − bikes − emptyDocks)`, i.e. docks neither holding a bike nor free (typically out of service). TfL does not report this directly. |
| `installed`, `locked`, `temporary` | `Installed`, `Locked`, `Temporary` | A station is **operational** when installed and not locked |
| `reportedAt` | newest `modified` among the availability properties | Shown as the station's last report time |
| `name`, `area` | `commonName` split on the last comma | `"River Street , Clerkenwell"` → `River Street` / `Clerkenwell` |

### Network statistics

`computeNetworkStats()` aggregates **operational stations only**: bikes, e-bikes (`null` if any station omits the count), free docks, total docks, unavailable docks, and stations with zero bikes or zero free docks.

### Availability levels

`lib/availability.ts` is the single source used by every view:

| Level | Count | Colour |
|---|---|---|
| `none` | 0 | `--cp-out` (red) |
| `low` | 1–3 | `--cp-low` (amber) |
| `ok` | 4+ | `--cp-ok` (green) |

### Freshness

`lib/format.ts` and `components/live/live-status.tsx`. Age is measured from when *our server* fetched TfL (`fetchedAt`):

| Age | Label |
|---|---|
| < 5 min | Live |
| 5–15 min | Delayed (with a Refresh action) |
| > 15 min | Out of date |
| Browser offline | Offline · showing last data received |

### Client payloads

- `GET /api/stations` returns a compact JSON array (`lib/tfl/compact.ts`), with `Cache-Control: s-maxage=30, stale-while-revalidate=30`, and `503` plus `Retry-After` on failure.
- The compact payload includes `rejectedCount` (TfL entries dropped by validation), which the Intelligence workspace reports as a data-quality check.
- `lib/tfl/packed.ts` (a packed string encoding, about 24 bytes per station) served the former landing-page map. No page uses it since the agent redesign; it is kept, with its tests, for a possible 3D network view.

### Place search (agent)

- `GET /api/places?q=` resolves a place name with TfL `StopPoint/Search` (modes: tube, national rail, overground, DLR, Elizabeth line, bus). The query must be 2–60 letters, digits, spaces or basic punctuation; anything else is `400`.
- `lib/tfl/places-parse.ts` keeps matches inside Greater London bounds (lat 51.2–51.8, lon −0.75–0.5), because TfL search also returns stops elsewhere (for example in Merseyside), puts hubs first, then rail, then bus, merges same-name matches within 400 m, and returns at most five.
- Results are cached on the server for a day (`'use cache'`, `cacheLife("days")`) and sent with `Cache-Control: public, max-age=3600, s-maxage=86400`. Failures return `503`; the agent then falls back to docking-station names and says so.

---

## 2. Historical pipeline

### Source

- Dataset: [`feregrino/london-cycles`](https://huggingface.co/datasets/feregrino/london-cycles). Per its dataset card, it holds 15-minute snapshots of every docking station, collected from the TfL BikePoint API since 2022-04-29.
- Revision used: `9c3fb2f6eea7db267780cbf2be51c81c44150c76` (from `metadata.json`).
- Source columns (dataset card): `query_time` (**naive UTC**), `place_id`, `bikes`, `empty_docks`, `docks`.

### Processing

The PySpark job that produced the exports lives **outside this repository** and is not committed here. The metric definitions below come from the export field names. They are cross-checked against the exported numbers where possible; where a definition is inferred rather than confirmed from the job's source, it says so.

### Exports (`data/historical`)

| File | Shape | Content |
|---|---|---|
| `metadata.json` | object | Source, dataset revision, generation time, schema version (`v2.0-cyclepulse`), total observations (199,293), unique stations (791), observation window |
| `network-summary.json` | object | Network-wide means and rates |
| `hourly-patterns.json` | `{ "0".."23": {…} }` | Per hour of day |
| `weekday-patterns.json` | `{ "Mon".."Sun": {…} }` | Per weekday present in the sample |
| `station-summary.json` | `{ "BikePoints_N": {…} }` | Per station |

Metric fields:

| Field | Meaning | Confidence |
|---|---|---|
| `avg_bikes` | Mean bikes available per station snapshot | From name |
| `avg_empty_docks` | Mean free docks per snapshot | From name |
| `avg_active_capacity` / `avg_capacity` | Mean `bikes + empty_docks` | Inferred: network `12.71 + 13.12 = 25.83` matches exactly |
| `avg_ratio` | Mean of `bikes / (bikes + empty_docks)` | Inferred: consistent with `avg_bikes / avg_active_capacity` (≈ 0.49) |
| `empty_rate_percent` | % of snapshots with zero bikes | Inferred from name |
| `global_full_rate_percent` | % of snapshots with zero free docks | Inferred from name |
| `sample_count` | Number of snapshots aggregated | From name |

### Coverage

- Window: `2022-05-01 01:15:20` to `2022-05-04 00:47:52` (naive timestamps as exported; displayed as **1–4 May 2022**).
- Weekdays: Sun, Mon and Tue are full. **Wed is partial** (3,164 snapshots, against about 65,000 for a full day). **Thu, Fri and Sat are missing.**
- Hours: all 24 are present, but overnight hours have fewer snapshots (as few as 2,373).
- Hours of day are assumed **UTC**, because the source `query_time` is naive UTC. London was on BST (UTC+1).
- 752 of the 791 historical station ids still exist in the live feed (checked 3 Dec 2026). The rest have since been removed or renumbered.

### Validation

`lib/historical/data.ts` validates every export when the module loads, which fails the build on bad data:

- Required numeric fields are finite, rates lie within 0–100, ratios within 0–1, and sample counts are non-negative integers.
- Hour keys are integers 0–23, weekday keys are Mon–Sun, and station ids match `BikePoints_\d+`.
- The station count must equal `metadata.unique_stations_tracked`.
- Missing hours or weekdays become `{ covered: false }`, **never zero**. Weekdays with under half the samples of the best-covered day are flagged `partial`.

### Serving

`GET /api/history` returns `buildHistorySummary()` (`lib/historical/summary.ts`): coverage, network means, hourly and weekday patterns (uncovered entries stay `covered: false`), the 12 stations most often empty in the sample (only stations with at least half the median sample count are ranked), and a compact per-station table. It is built statically. The agent fetches it once per tab for history questions and station cards; the Intelligence page reads the same summary at build time.

### Interpretation rules (enforced in the UI)

1. Historical figures are always labelled with their window (1–4 May 2022) and shown in the historical colour.
2. Snapshots are never described as journeys, trips, usage or demand.
3. Missing coverage is shown as missing, never as zero.
4. No station-level hourly data is shown, because the export doesn't contain it.

---

## Regenerating the historical exports

Not possible from this repository. To refresh, run the external PySpark job against a pinned dataset revision. Then replace the files in `data/historical` with the same schema, update `metadata.json`, and run `npm test`. The validation tests fail if the schema drifts.
