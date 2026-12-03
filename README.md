<p align="center">
  <img src="public/brand/cyclepulse-logo.svg" alt="CyclePulse" height="44" />
</p>

<p align="center"><strong>Find your next ride.</strong><br/>An agent-first workspace for London's cycle hire: live bikes, docks and journeys, explained.</p>

---

CyclePulse is a web app for people riding London's cycle hire scheme. Ask it for a bike, a free dock or a ride somewhere. **CyclePulse Agent** checks live Transport for London availability, ranks pickup and return stations transparently, keeps backups ready and shows every tool call it made. Historical context comes from an Apache Spark analysis of a limited May 2022 sample of station snapshots, always labelled as such.

> **Status:** V1 is live at **<https://cyclepulse-london.vercel.app>** (release `v1.0.0`, commit `eaf75d8`, deployed 3 December 2026). New feature work is paused. See [PROJECT_PROGRESS.md](PROJECT_PROGRESS.md).
>
> CyclePulse is an independent project. It is not affiliated with or endorsed by Transport for London.

## Features

**Built**

- **CyclePulse Agent** (`/`). A rules-based agent (**no language model connected**) that turns requests such as "find me a bicycle nearby", "where can I return my bicycle?" or "I want to cycle to London Bridge" into real tool calls: live fetch, place resolution, ranking, backups, journey assembly. Answers are cards with ranked stations, a journey timeline, score breakdowns and follow-ups. Runs can be cancelled and retried. See [AGENT_ARCHITECTURE.md](AGENT_ARCHITECTURE.md).
- **Context panel.** A live map with the answer's pins and straight-line legs over every station's current availability, plus the run's real activity log. Resizable and collapsible on desktop; a full-screen sheet on mobile.
- **Journey Confidence Engine.** A transparent weighted score (availability, proximity, backups, freshness) with adjustable weights. It is a ranking heuristic, not a probability. See [RECOMMENDATION_ENGINE.md](RECOMMENDATION_ENGINE.md).
- **Journey planner** (`/journey`), **Saved commutes** (`/commutes`, stored only in this browser) and **System activity** (`/activity`, every tool call this session).
- **Explore** (`/explore`). A live map of ~795 stations with clustering, bike, dock and e-bike filters, near-me, a station drawer and a list view.
- **Intelligence** (`/intelligence`). Live feed checks (validation rejects, capacity consistency, freshness), the historical sample's coverage including missing weekdays, the two data pipelines, and the ranking method.
- **Light, Dark and System appearance**, persisted without a flash, with themed maps and charts.
- **Honest data.** Every live figure shows its fetch time; no counts are shown when TfL is unavailable; distances are labelled straight-line; there are no journey durations (no verified routing service) and no forecasts.
- **Universal search.** <kbd>⌘K</kbd> / <kbd>Ctrl K</kbd> searches every station and jumps between workspaces.

**Planned** (see [PROJECT_PROGRESS.md](PROJECT_PROGRESS.md)): an illustrative 3D intelligence core reflecting real run states, in-app monitoring sessions while the tab is open, offline support, a CSP, and verified journey durations if a routing service is integrated.

## Technology

| Layer | Choice |
|---|---|
| Framework | Next.js 16.5 (App Router, Cache Components, Partial Prerendering), React 19.3 |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS 4.3, CSS-variable design tokens |
| Components | shadcn/ui (Radix), Magic UI (Number Ticker, Animated Beam), Motion |
| Maps | MapLibre GL JS with OpenFreeMap tiles |
| Validation | zod (agent tool inputs, stored preferences, intents) |
| Icons | Hugeicons (free set) |
| Type | Manrope + Geist Mono via `next/font` |
| Testing | Vitest |
| Historical pipeline | Apache Spark (PySpark), run outside this repository; exports in `data/historical` |

## Architecture

```mermaid
flowchart LR
  subgraph Server["Next.js server"]
    TfL["TfL Unified API<br/>/BikePoint · /StopPoint/Search"] -->|"fetch · timeout"| Cache["'use cache'<br/>stations 60 s · places 1 day"]
    Cache --> Parse["Validate & normalise<br/>lib/tfl/*"]
    Parse --> Stations["GET /api/stations"]
    Parse --> Places["GET /api/places"]
    JSON["data/historical/*.json<br/>(Spark exports, committed)"] --> Hist["GET /api/history<br/>static"]
  end
  subgraph Browser
    Agent["CyclePulse Agent<br/>intent → plan → tools"] --> Engine["Journey Confidence<br/>ranking"]
    Agent --> Blocks["Answer cards · context map · activity log"]
    Explore["Explore map"]
    Intel["Intelligence"]
  end
  Stations --> Agent & Explore & Intel
  Places --> Agent
  Hist --> Agent
  JSON -->|"read at build"| Intel
```

- **Live data is never prerendered.** Every workspace is a static shell; live counts are fetched from `/api/stations` after load and always shown with their fetch time.
- **TfL is called by the server, not the browser.** One TfL request per minute serves every visitor. An optional `TFL_APP_KEY` stays server-side.
- **Failures are explicit.** Network errors, timeouts, malformed payloads and empty responses produce a clear "unavailable" state, never estimates. Thrown errors are not cached, so a TfL outage clears as soon as TfL recovers.
- **Historical exports fail the build if malformed.** Missing hours and weekdays are modelled as *not covered*, never zero.

## Getting started

Requirements: Node.js ≥ 22.18 (Node 24 recommended) and npm.

```bash
npm ci
cp .env.example .env.local   # optional; every variable is optional
npm run dev                  # http://localhost:3000
```

| Script | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / server |
| `npm run lint` | ESLint (Next.js core-web-vitals + TypeScript rules) |
| `npm run typecheck` | Generates Next.js route types (`next typegen`), then runs `tsc --noEmit` |
| `npm test` | Vitest unit tests (TfL parsing, historical validation, agent workflows, ranking, place search) |
| `npm run brand:generate` | Regenerate every logo, icon and OG asset from `lib/brand/geometry.ts` |

### Environment variables

All are optional. See [.env.example](.env.example).

| Variable | Scope | Purpose |
|---|---|---|
| `TFL_APP_KEY` | Server only | TfL Unified API key. Raises TfL's rate limit. |
| `NEXT_PUBLIC_SITE_URL` | Public | Canonical origin for metadata and Open Graph URLs. |

## Historical data methodology

The historical figures come from an Apache Spark (PySpark) job that aggregated 15-minute station snapshots from the [`feregrino/london-cycles`](https://huggingface.co/datasets/feregrino/london-cycles) dataset. That job runs outside this repository; only its validated JSON summaries are committed. [DATA_PIPELINE.md](DATA_PIPELINE.md) covers the schema, metric definitions, validation rules and caveats.

### Limitations

- **The sample is small.** It covers **1–4 May 2022**: Sunday, Monday, Tuesday, and Wednesday until 00:47. Thursday to Saturday are absent, Wednesday is partial, and no other season is represented.
- **Snapshots are not journeys.** They record how many bikes and free docks a station had at each moment. They don't measure trips or demand.
- **Hours are UTC.** The source records naive UTC timestamps, and London was on BST (UTC+1).
- **Live data reflects TfL's feed,** which can lag the street by a few minutes.
- **Distances are straight-line,** never walking or riding routes.

## Deployment

**Production:** <https://cyclepulse-london.vercel.app>. It runs on Vercel's Hobby plan (personal, non-commercial), deployed through Vercel's GitHub integration.

| | |
|---|---|
| Production branch | `main`. Every push to `main` deploys to production; other branches and pull requests get protected preview deployments. |
| Release | `v1.0.0`, commit `eaf75d8`, released through pull request #1. CI (lint, typecheck, tests, build) and the Vercel preview build both passed before `main` was fast-forwarded. |
| Build | Vercel's Next.js preset: `npm install`, then `npm run build` (`prebuild` copies the MapLibre worker into `public/vendor/`). |
| Environment variables | None are required. `TFL_APP_KEY` is optional and raises TfL's rate limit. If you use it, add it only in the Vercel dashboard (Project → Settings → Environment Variables) and never commit it. `NEXT_PUBLIC_SITE_URL` is optional; when it's unset, Vercel's production URL is used. |
| Paid services | None. |

To release a change: open a pull request into `main`, wait for CI and the Vercel preview to pass, then merge. Any Node.js host that runs `next start` also works. The in-memory cache is per instance; that's acceptable because the upstream is cheap and public.

## Data attribution

- Live data: **Powered by TfL Open Data.** Contains OS data © Crown copyright and database rights 2016 and Geomni UK Map data © and database rights [2019].
- Historical data: adapted from [`feregrino/london-cycles`](https://huggingface.co/datasets/feregrino/london-cycles) by feregrino on Hugging Face, licensed [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) and derived from the TfL BikePoint API. CyclePulse's aggregated summaries in `data/historical/` are shared under the same licence (see [data/historical/LICENSE.md](data/historical/LICENSE.md)).

See [DATA_ATTRIBUTION.md](DATA_ATTRIBUTION.md) for details and the licensing decisions taken for V1.

## Documentation

| Document | Contents |
|---|---|
| [AGENT_ARCHITECTURE.md](AGENT_ARCHITECTURE.md) | Intent → plan → tools → validation → recommendation → response; run states, memory |
| [TOOL_REGISTRY.md](TOOL_REGISTRY.md) | Every agent tool, its inputs, outputs and failure modes; intents and their plans |
| [RECOMMENDATION_ENGINE.md](RECOMMENDATION_ENGINE.md) | Journey Confidence scoring, candidate rules, guarantees |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Tokens (light and dark), type scale, colour and contrast rules, components, motion |
| [BRAND_GUIDELINES.md](BRAND_GUIDELINES.md) | Logo construction, variants, clear space, misuse |
| [DATA_PIPELINE.md](DATA_PIPELINE.md) | Live and historical pipelines, schemas, validation |
| [DATA_ATTRIBUTION.md](DATA_ATTRIBUTION.md) | Sources, licences, required notices |
| [PROJECT_PROGRESS.md](PROJECT_PROGRESS.md) | Milestones, decisions, test results, open issues |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Workflow, conventions, checks |
| [SECURITY.md](SECURITY.md) | Reporting, secrets handling, headers |

## Licence

**No software licence has been chosen yet.** Until one is added, all rights to the source code are reserved by the author. Dataset licences are separate from the software licence and are described in [DATA_ATTRIBUTION.md](DATA_ATTRIBUTION.md).
