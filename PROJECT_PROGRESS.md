# Project progress

Last updated: 3 December 2026. Status: **local development; not deployed.** Public deployment waits for full local verification and the owner's approval.

## Milestones

| # | Milestone | Status |
|---|---|---|
| 1 | Repository audit | ✅ Done |
| 2 | Design system | ✅ Done ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)) |
| 3 | Landing page and application shell | ✅ Done |
| 3a | Brand identity and assets | ✅ Done ([BRAND_GUIDELINES.md](BRAND_GUIDELINES.md)) |
| 3b | Icon library: Lucide → Hugeicons | ✅ Done |
| 3c | Repository, documentation and CI | ✅ Done |
| 4 | `/explore`: live map, clustering, filters, geolocation, station drawer, list view | ⏳ Next |
| 5 | Station detail | Planned |
| 6 | `/insights`: historical analytics workspace | Planned |
| 7 | PWA offline support (service worker; cached data labelled as cached) | Planned |
| 8 | Optional 3D scene (dynamic import + static fallback) | Planned |
| 9 | Performance and accessibility audit, CSP, deployment preview | Planned |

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
2. **TfL failure UI** is implemented but has not been visually tested against a real outage.
3. **Cache revalidation over time** has not yet been observed on a deployed instance.
4. **`/explore` and `/insights`** are placeholder pages that say so ("In development").
5. **Dataset ShareAlike question.** The owner must decide whether to label `data/historical/` as CC BY-SA 3.0 before any public release. See [DATA_ATTRIBUTION.md](DATA_ATTRIBUTION.md).
6. **No software licence chosen.** This awaits the owner's decision.
7. **The PySpark job is not in this repository.** The exports can't be regenerated from here.

## Next: Milestone 4, `/explore`

These are planned:

- Map rendering with clustering, a bikes/docks mode, filters (e-bikes, minimum count) and geolocation on user action.
- Straight-line distance labels.
- A station drawer on mobile and a side panel on desktop.
- An accessible list alternative.
- Deep links from the palette (`?station=`, `?mode=`, `?locate=1`).

The map library and tile provider (licence, key requirements and attribution) will be chosen and documented first.
