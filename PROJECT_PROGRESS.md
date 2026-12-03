# Project progress

Last updated: 3 December 2026. Status: **V1 deployed to production at <https://cyclepulse-london.vercel.app>** (release `v1.0.0`, commit `eaf75d8`). New feature development is frozen while the owner works on university coursework; phases 6, 7 and the rest of 9 are paused.

## V1 production release (3 December 2026)

| Item | Detail |
|---|---|
| URL | <https://cyclepulse-london.vercel.app> |
| Host | Vercel Hobby plan (personal, non-commercial), project `cyclepulse-london`, GitHub integration, production branch `main` |
| Commit | `eaf75d8` (tag `v1.0.0`), merged as pull request #1 by fast-forwarding `main` from `e3125c7`. No history rewritten. |
| Vercel deployment | Built and ready at 15:42 UTC (`th8G58Wb…`); the preview of the same commit passed first |
| Environment variables | None set. None are required; `TFL_APP_KEY` is optional. |

**Pre-release checks (local, commit `eaf75d8`)**

| Check | Result |
|---|---|
| Lint, typecheck, tests, build | Lint 0 problems. Typecheck 0 errors. 81 of 81 tests passed. Build produced 19 routes. GitHub CI also passed on the PR. |
| Dependencies | `npm audit`: 0 vulnerabilities |
| Secrets | No keys, tokens or private keys in any commit. No `.env` files tracked. No TfL key in the client bundle; the key is read only in `server-only` modules. |
| Private material | No coursework briefs, reports, notebooks or student information in the repository. `data/historical/` holds only the five aggregated JSON exports, the same files as the owner's web-export archive. They contain no code, text or names. |
| Licensing | TfL attribution, the OS and Geomni notices and the non-endorsement statement appear on every workspace page and the privacy page; the map shows "Powered by TfL Open Data". The historical summaries are marked CC BY-SA 3.0 (`data/historical/LICENSE.md`), and the credits link the licence. There is still no software licence. |
| Security headers | `nosniff`, `DENY` framing, strict referrer, a Permissions-Policy limiting geolocation to this site, and HSTS (added by Vercel). No `x-powered-by` header. |

**Checks on the deployed site (Playwright, Chromium)**

| Area | Result |
|---|---|
| Routes | All 8 workspaces return 200. `/insights` redirects (307) to `/intelligence`; an unknown path returns 404. Manifest and Open Graph image return 200. |
| Live TfL data | `/api/stations` returned 795 stations, 0 rejected and about 8,700 bikes. On repeat requests the server cache refreshed within about a minute, and responses still served from the cache are marked STALE. |
| Agent workflows | Nearby bike, journey to London Bridge, why, alternatives, frequently empty, commute with none saved, and unrecognised input all returned honest answers. Journey form, save, Commutes and Check now recorded 2 runs and 10 tool calls in Activity. |
| Failure states | Location denied, TfL 503 (simulated), place search 503 (falls back to station names), unknown place, and cancel mid-fetch were each handled honestly, with no page errors. |
| Map | MapLibre canvas renders at 1440 and 390 px; OpenFreeMap tiles return 200; the attribution reads "Powered by TfL Open Data \| OpenFreeMap © OpenMapTiles Data from OpenStreetMap". |
| Historical insights | Intelligence shows the live checks (all pass), the May 2022 sample (199,293 snapshots, 791 stations) labelled "not a forecast", and the missing weekdays labelled as missing. |
| Mobile and themes | Light and dark at 1440 and 390 px: no horizontal overflow and no console errors. Dark, Light and System (follows the OS) all apply; the choice persists across reloads. Clear local data removes preferences and commutes and keeps the theme. |

## CyclePulse OS redesign (branch `redesign/agent-os`)

The product was reimagined as an agent-first workspace. The earlier milestones (below) are kept as history; the TfL integration, historical exports and validation, the Explore map, tests and GitHub configuration were preserved.

| Phase | Scope | Status |
|---|---|---|
| 1 | Audit and agent-first architecture | ✅ Done |
| 2 | Shell: desktop rail, conversation, resizable context panel; mobile tab bar, More sheet, floating composer, map sheet | ✅ Done |
| 3 | Agent: deterministic intents, plans, 9 validated tools, run states, cancel and retry, session memory | ✅ Done ([AGENT_ARCHITECTURE.md](AGENT_ARCHITECTURE.md), [TOOL_REGISTRY.md](TOOL_REGISTRY.md)) |
| 4 | Journey Confidence Engine; Journey planner, Saved commutes, System activity, Settings | ✅ Done ([RECOMMENDATION_ENGINE.md](RECOMMENDATION_ENGINE.md)) |
| 5 | Light, Dark and System themes (no flash; themed maps and controls) | ✅ Done |
| 6 | 3D intelligence core and procedural characters (lazy-loaded, static fallback, reflects real run states) | Not started |
| 7 | Monitoring sessions (while the tab is open only; no background claims) | Not started |
| 8 | Intelligence workspace | ✅ First version: live checks, coverage, pipeline, method |
| 9 | Mobile, accessibility and performance audit; CSP | Partly: mobile layouts checked; full audit pending |
| 10 | Test and verification pass | ✅ For phases 1–5 and 8 (below) |

### Audit findings that shaped the redesign

- There was **no recommendation engine** to preserve. Ranking existed only as "nearest first" in Explore, so the Journey Confidence Engine is new.
- The landing page, marketing sections, site header and footer and the app shell were replaced by the OS shell. Each was checked as unused before deletion. `/insights` (a placeholder) now redirects to `/intelligence` (temporary redirect).
- **The TfL attribution lived in the deleted site footer.** It was restored as `DataCredits` at the foot of every workspace and the privacy page.
- `lib/tfl/packed.ts` and `components/ui/number-ticker.tsx` are no longer used by any page. They're kept for the planned 3D view; remove them if that changes.

### Decisions to confirm with the owner

- **Icons:** the brief lists Lucide React, but Hugeicons replaced Lucide earlier at the owner's request, so Hugeicons was kept.
- **Logo:** the existing original C + pulse mark was kept and given a theme-aware `auto` tone, rather than replaced. A new mark can be designed if wanted.
- **next-themes** was tried and removed in favour of a ~15-line first-party script (React 19 warns about scripts rendered by client components). Behaviour is the same: persisted choice, System follows the OS, no flash.
- **Recharts** was not added; the existing accessible SVG chart covers current needs. Not adding it follows the brief's "no unnecessary dependencies".
- **No routing service** is integrated, so no journey or walking times are shown anywhere. TfL Journey Planner is the candidate if durations are wanted.

### Redesign verification (3 December 2026, local, against the running dev server)

| Check | Result |
|---|---|
| `npm run lint` | ✅ 0 problems |
| `npm run typecheck` | ✅ 0 errors |
| `npm test` | ✅ 6 files, 81 tests (agent workflows, ranking, intents, place parsing, storage, TfL, historical) |
| `npm run build` | ✅ 19 routes; every workspace static; `/api/stations` and `/api/places` dynamic; `/api/history` static |
| 8 routes × light/dark × 1440/390 | ✅ All 200, no horizontal overflow, theme class applied, no app console errors (only headless SwiftShader GPU notices) |
| Agent: "Find me a bicycle nearby" (granted, Waterloo) | ✅ 4 tool calls; Waterloo Station 1 first (90 m, 28 bikes, 96) |
| Agent: "I want to cycle to London Bridge" | ✅ 6 tool calls; place via TfL search; walk 90 m · cycle 1.9 km · walk 60 m, labelled straight-line, no times |
| Agent: why / alternatives / frequently empty / commute with none saved / nonsense | ✅ Explanation table; previous pick excluded after a fresh fetch; historical table with live "bikes now"; clarifications instead of guesses |
| Location denied | ✅ Run stops with "Your location isn't available. Try naming a place…" |
| `/api/stations` returning 503 | ✅ "Live availability couldn't be loaded from TfL. Nothing has been estimated…" with retry |
| `/api/places` returning 503 | ✅ Falls back to docking-station names, labelled in the activity log |
| Unknown place | ✅ "I couldn't find "xyzzyqq" in London…" |
| Cancel during a slow fetch | ✅ Run marked Cancelled; no later steps ran |
| Journey form → Save as commute → Check now → Activity | ✅ Commute ran with stored coordinates (4 tool calls, no geocoding); Activity listed 2 runs and 10 tool calls |
| Settings | ✅ Weights normalise; all-zero refused; Clear local data removes preferences and commutes and keeps the theme |

## Earlier milestones (before the redesign)

| # | Milestone | Status |
|---|---|---|
| 1 | Repository audit | ✅ Done |
| 2 | Design system | ✅ Done ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)) |
| 3 | Landing page and application shell | ✅ Done, then replaced by the OS shell |
| 3a | Brand identity and assets | ✅ Done ([BRAND_GUIDELINES.md](BRAND_GUIDELINES.md)) |
| 3b | Icon library: Lucide → Hugeicons | ✅ Done |
| 3c | Repository, documentation and CI | ✅ Done |
| 4 | `/explore`: live map, clustering, filters, geolocation, station drawer, list view | ✅ Done (kept in the redesign) |
| 5 | Station detail | Superseded by the agent's station card and Explore drawer |
| 6 | `/insights`: historical analytics workspace | Superseded by `/intelligence` |
| 7 | PWA offline support (service worker; cached data labelled as cached) | Planned |
| 8 | Optional 3D scene (dynamic import + static fallback) | Folded into redesign phase 6 |
| 9 | Performance and accessibility audit, CSP, deployment preview | Folded into redesign phase 9 |

## 1. Audit (starting point)

The repository was a fresh `create-next-app` scaffold: Next.js 16.5 with Cache Components, React 19.3, Tailwind 4.3, and shadcn initialised but unused. It contained five validated-looking PySpark JSON exports in `data/historical/`. It had **no TfL integration, types, caching, tests or error handling yet**, so these were built rather than carried forward. No git history existed for the project.

Findings about the historical exports that shaped the product:

- They cover only **1–4 May 2022**. Thursday to Saturday are missing and Wednesday is partial.
- Timestamps are naive UTC.
- Data is aggregated per station, with no station-level hourly breakdown.
- 752 of the 791 station ids still exist in the live feed.

## 2–3. Design system, landing page and shell

**Implemented**

- Token system in `app/globals.css`: primitives, a shadcn semantic mapping, and Tailwind `@theme` utilities. It includes a contrast-checked neutral ramp and availability colours, each with fill, ink and wash variants.
- Live TfL pipeline (`lib/tfl/*`):
  - Server-only fetch with `'use cache'` and a custom `live` profile (60 s, expiring under 5 min so it is never prerendered).
  - Validation and normalisation.
  - A compact `/api/stations` route.
  - A packed transport encoding for the landing map.
- Historical loader (`lib/historical/data.ts`): validates at import, and models missing coverage as `covered: false`.
- Landing page:
  - Hero with the live network preview (all ~795 stations, keyboard-navigable) and live statistics.
  - Feature bento.
  - Historical insights teaser with an accessible line chart and table view.
  - Animated pipeline diagram.
  - Data sources and limitations.
  - CTA.
- Application shell: desktop navigation rail and mobile tab bar with safe areas, plus the ⌘K / Ctrl K / `/` command palette with live station search.
- Error boundary, global error, 404, privacy page, PWA manifest and route loading state.

**Key decisions**

- **Cache Components over route-level revalidation.** The page shell prerenders and the live sections stream in. The `expire` value below 5 minutes guarantees that live counts never end up in static HTML.
- **Packed map payload.** The home page went from 684 KB to 362 KB raw (66 KB gzipped). Station names load lazily on first interaction.
- **SVG network preview, not a map library, on the landing page.** It needs no tiles, no third-party requests and no API key, and renders instantly. The full interactive map comes in Milestone 4.
- **Hours labelled UTC**, because the dataset card defines `query_time` as naive UTC.

## 3a. Brand

An original C + pulse + dock logomark with full and micro optical sizes. Every asset (SVG, ICO, PNG, maskable, Open Graph) is generated from `lib/brand/geometry.ts` by `npm run brand:generate`. The wordmark is outlined from Manrope Bold. Typography is Manrope for UI and Geist Mono for numbers.

## 3b. Hugeicons

`lucide-react` was replaced with `@hugeicons/react` and `@hugeicons/core-free-icons`, used through `components/ui/icon.tsx`. The shadcn primitives were regenerated with `iconLibrary: "hugeicons"`, and unused components and `next-themes` were removed.

## 3c. Repository and CI

- Rewritten `.gitignore`: secrets, raw data, private academic material, build output.
- `.env.example` with empty placeholders.
- Documentation set (README, CONTRIBUTING, SECURITY, DESIGN_SYSTEM, BRAND_GUIDELINES, DATA_PIPELINE, DATA_ATTRIBUTION).
- GitHub Actions CI: `npm ci`, then lint, typecheck, test and build on Node 24.
- Security headers in `next.config.ts`.

## 4. Explore (live map)

**Implemented**

- **Map:** MapLibre GL JS 6.20 with OpenFreeMap Positron tiles, which need no key and set no cookies.
  - The base style is brand-tinted, and the road-shield layers that warn are removed before it is applied.
  - Clustering applies only below zoom 12. The opening city view shows every station's availability colour.
  - Station counts are printed on markers from zoom 14.3, and empty stations are drawn hollow, so a level never relies on colour alone.
  - Hit targets are ±12 px around each marker.
  - Zoom and "my location" controls are custom and labelled.
- **Filters:**
  - Bikes or docks.
  - E-bikes only: unknown e-bike counts are excluded, never counted as zero.
  - Minimum count: any, 1+ or 4+.
  - Built from native radios and checkboxes.
- **Near me:**
  - A one-off `getCurrentPosition`, only on a user action.
  - The list is sorted by straight-line distance, and the map frames you plus the three nearest matching stations.
  - Clear messages for denied, unavailable, timed-out and unsupported location, and for being outside the hire area.
- **Station details:**
  - Desktop: in the side panel. Mobile: in a non-modal bottom drawer.
  - Shows bikes (classic and e-bike), free docks, docks out of use, distance, freshness, TfL's per-station change time, and a "Copy link" action.
- **List alternative:** every filtered station, searchable, in pages of 50.
- **URL contract:** `?station`, `?mode`, `?ebikes`, `?min` and `?locate` are kept in sync with `replaceState`. Changes made by the command palette while the page is open are picked up.
- **Live data:** from `/api/stations`, refreshed every 60 s while the tab is visible. A failed refresh keeps the last data, says so, and lets the freshness label escalate. A failed first load shows an explicit "unavailable" state, with no old or estimated counts.
- **Map failure:** if WebGL or the style fails, a "map couldn't load" state points to the list.

**Decisions**

- **TfL's per-station `modified` time is shown as information, not a staleness warning.** At 04:50 the median station's counts had last changed 5 h earlier, and 723 of 795 stations were over an hour old. The timestamp marks the last change, not the last check, so a warning would have been false.
- **`NbBikes` = `NbStandardBikes` + `NbEBikes`** was verified for all 795 stations before the drawer showed "N classic".

## Verification (3 December 2026, local, Node 24.15 / npm 12.2)

| Check | Result |
|---|---|
| `npm run lint` | ✅ 0 problems |
| `npm run typecheck` | ✅ 0 errors (from a clean checkout, after `next typegen`) |
| `npm test` | ✅ 3 files, 33 tests passed |
| `npm run build` | ✅ 13 routes; `/` partial prerender, `/api/stations` dynamic, the rest static |
| Lockfile with npm 11 (the version CI's Node 24 ships) | ✅ `npm ci --dry-run` succeeds |
| Production smoke test | ✅ All routes 200, unknown route 404; `/api/stations` returns live data; security headers present; TfL attribution rendered |
| Visual check | ✅ 1440 / 768 / 390 / 320px: no horizontal overflow, no console errors |
| Command palette | ✅ "water" → Waterloo Bridge first → Enter navigates to `/explore?station=BikePoints_377` |

## Lessons

- **`'use cache'` and try/catch.** Catching inside a cached call during prerendering swallowed Next.js's internal "dynamic use cache" signal and logged a false error. The fix is `unstable_rethrow(error)` at the top of the `catch`.
- **Never import constants for server code from a `"use client"` module.** On the server they become client references, so every packed coordinate was `NaN`. Shared constants now live in `lib/geo/network-frame.ts`, and a test guards against this.
- **Tailwind token names can collide with built-in utilities.** A colour named `none` broke `fill-none` and `bg-none`, so it was renamed to `out`.
- **Type-check from a clean checkout.** Next.js generates the global `LayoutProps` and `PageProps` helpers in `.next/types` during `dev` and `build`. Locally they already existed, so `tsc --noEmit` passed, but the first CI run failed. The fix is `typecheck: next typegen && tsc --noEmit`, verified by deleting `.next` and `next-env.d.ts` and re-running.
- **opentype.js 2.0's `toPathData`** flips Y by default and can emit `NaN`. The brand script has its own serialiser, which rejects non-finite values.

## Known issues and open items

1. **Two RSC payloads (~100 KB each) on `/`.** This appears to be framework partial-prefetch behaviour; to investigate in Milestone 9.
2. **TfL failure UI** has been tested in production with simulated 503 responses, but not during a real TfL outage.
3. **Rate limits.** The app has no request rate limiting of its own; it relies on Vercel's CDN caching and Hobby-plan limits. Without `TFL_APP_KEY`, TfL's anonymous rate limit applies, which the server's 60-second shared cache keeps well within.
4. **Session state is per tab and in memory.** A full page reload (not client navigation) starts a new session; this is intended and stated on the Activity page.
5. **Dataset licensing.** The historical summaries were marked CC BY-SA 3.0 for V1 (see [DATA_ATTRIBUTION.md](DATA_ATTRIBUTION.md)). If they are ever used in assessed coursework, check the module's rules on publishing work first.
6. **No software licence chosen.** This awaits the owner's decision.
7. **The PySpark job is not in this repository.** The exports can't be regenerated from here.

### Milestone 4 browser checks (Playwright, Chromium with SwiftShader WebGL)

| Scenario | Result |
|---|---|
| Desktop 1440: map, clusters, legend, list | ✅ 795 of 795 stations, no console errors |
| Docks + 4+ filter | ✅ 694 of 795; URL `?mode=docks&min=4` |
| Deep link `?station=BikePoints_377` | ✅ Panel "Waterloo Bridge"; Esc closes and clears the URL |
| Near me (granted, Waterloo) | ✅ Nearest first: Waterloo Station 1 · 90 m, 2 · 100 m, 3 · 130 m |
| Near me (denied) | ✅ Permission message shown |
| `/api/stations` returning 503 | ✅ "Live availability is unavailable" plus Try again; no counts shown |
| Mobile 390 and 320: map, list, drawer | ✅ No horizontal overflow, no console errors |
| Reduced motion | ✅ No errors; camera moves jump instead of animating |
