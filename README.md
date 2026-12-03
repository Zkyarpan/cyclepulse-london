<p align="center">
  <img src="public/brand/cyclepulse-logo.svg" alt="CyclePulse" height="44" />
</p>

<p align="center"><strong>Find your next ride.</strong><br/>Live bicycle availability and data-driven cycling insights across London.</p>

---

CyclePulse is a web app for people riding London's cycle hire scheme. It answers the kerbside question, *"is there a bike (or a free dock) near me right now?"*, with live data from Transport for London. It adds historical context from an Apache Spark analysis of station availability snapshots.

> **Status:** in active development, not yet deployed. See [PROJECT_PROGRESS.md](PROJECT_PROGRESS.md) for what's built and what's next.
>
> CyclePulse is an independent project. It is not affiliated with or endorsed by Transport for London.

## Features

**Built**

- **Live network preview.** All ~795 docking stations plotted from the TfL BikePoint API and coloured by bikes or free docks. Hover, tap or use the arrow keys to inspect a station.
- **Live network statistics.** Bikes, e-bikes, free docks, open stations and stations without bikes, computed per request from a shared 60-second cache.
- **Honest freshness.** Every live figure shows when it was fetched. Data is labelled *Delayed* after 5 minutes and *Out of date* after 15, and offline is labelled explicitly.
- **Universal search.** <kbd>⌘K</kbd> / <kbd>Ctrl K</kbd> (or <kbd>/</kbd>) opens a command palette that searches every station by name or area, with live counts.
- **Historical insights preview.** Hourly availability from 199,293 Spark-aggregated snapshots, with the limited May 2022 sample labelled prominently.
- **Original brand system.** A C + pulse logomark generated from a single geometry source into SVG, ICO and PNG assets, plus the PWA manifest and Open Graph image.
- **Accessible, responsive shell.** Light-first design tokens, a desktop navigation rail, a mobile tab bar with safe-area support, reduced-motion support, and keyboard access throughout.

**Planned** (see [PROJECT_PROGRESS.md](PROJECT_PROGRESS.md)): the map-first Explore page with clustering and geolocation, station detail, the full Insights workspace, offline support with a service worker, and a 3D city scene.

## Technology

| Layer | Choice |
|---|---|
| Framework | Next.js 16.5 (App Router, Cache Components, Partial Prerendering), React 19.3 |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS 4.3, CSS-variable design tokens |
| Components | shadcn/ui (Radix), Magic UI (Number Ticker, Animated Beam), Motion |
| Icons | Hugeicons (free set) |
| Type | Manrope + Geist Mono via `next/font` |
| Testing | Vitest |
| Historical pipeline | Apache Spark (PySpark), run outside this repository; exports in `data/historical` |

## Architecture

```mermaid
flowchart LR
  subgraph Live["Live (per request)"]
    TfL["TfL Unified API<br/>/BikePoint"] -->|"fetch · 10 s timeout"| Cache["Server cache<br/>'use cache' · cacheLife('live')<br/>60 s fresh · 4 min max"]
    Cache --> Parse["Validate & normalise<br/>lib/tfl/parse.ts"]
  end
  subgraph Historical["Historical (build time)"]
    HF["london-cycles dataset<br/>Hugging Face"] --> Spark["Apache Spark<br/>PySpark aggregation"]
    Spark --> JSON["data/historical/*.json"]
    JSON --> Validate["Validated at import<br/>lib/historical/data.ts"]
  end
  Parse --> RSC["Server Components<br/>(streamed in Suspense)"]
  Parse --> API["GET /api/stations<br/>compact JSON"]
  Validate --> RSC
  RSC --> UI["CyclePulse UI"]
  API --> Palette["⌘K search · map details"]
  Palette --> UI
```

- **Live data is never prerendered.** The `live` cache profile expires in under 5 minutes, so Next.js leaves it out of the static shell. The page shell is static, and live sections stream in behind skeletons.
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
| `npm test` | Vitest unit tests (parsing, validation, encoding) |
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

The project is not deployed yet. When it is, Vercel is the intended target:

1. Import the GitHub repository into Vercel (framework preset: Next.js; build `npm run build`; install `npm ci`).
2. Optionally set `TFL_APP_KEY` (server) and `NEXT_PUBLIC_SITE_URL` in the project's environment variables.
3. Deploy a preview first and verify that live data loads, the freshness labels are correct, and the error states display.

Any Node.js host that runs `next start` also works. The in-memory cache is per instance; that's acceptable here because the upstream is cheap and public.

## Data attribution

- Live data: **Powered by TfL Open Data.** Contains OS data © Crown copyright and database rights 2016 and Geomni UK Map data © and database rights [2019].
- Historical data: [`feregrino/london-cycles`](https://huggingface.co/datasets/feregrino/london-cycles) on Hugging Face, declared CC BY-SA 3.0 on its dataset card, derived from the TfL BikePoint API.

See [DATA_ATTRIBUTION.md](DATA_ATTRIBUTION.md) for details and open licensing questions.

## Documentation

| Document | Contents |
|---|---|
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Tokens, type scale, colour and contrast rules, components, motion |
| [BRAND_GUIDELINES.md](BRAND_GUIDELINES.md) | Logo construction, variants, clear space, misuse |
| [DATA_PIPELINE.md](DATA_PIPELINE.md) | Live and historical pipelines, schemas, validation |
| [DATA_ATTRIBUTION.md](DATA_ATTRIBUTION.md) | Sources, licences, required notices |
| [PROJECT_PROGRESS.md](PROJECT_PROGRESS.md) | Milestones, decisions, test results, open issues |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Workflow, conventions, checks |
| [SECURITY.md](SECURITY.md) | Reporting, secrets handling, headers |

## Licence

**No software licence has been chosen yet.** Until one is added, all rights to the source code are reserved by the author. Dataset licences are separate from the software licence and are described in [DATA_ATTRIBUTION.md](DATA_ATTRIBUTION.md).
