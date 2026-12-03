# Contributing

This repository is private. These notes describe how the project is developed, so that work stays consistent.

## Setup

```bash
npm ci
cp .env.example .env.local   # optional
npm run dev
```

You need Node.js ≥ 22.18 (Node 24 recommended). Before writing framework code, read the bundled Next.js docs in `node_modules/next/dist/docs/`: this Next.js version has APIs that differ from older releases (see [AGENTS.md](AGENTS.md)).

## Before you push

Run the same checks as CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)):

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

For UI changes, also check the page at 1440, 768, 390 and 320px. Confirm there is no horizontal overflow and no console errors, and check the page with reduced motion turned on.

## Data rules (non-negotiable)

These rules come from the product brief and are enforced in review:

1. **Never replace real data with mock data**, even temporarily, to improve a screenshot. If the data is unavailable, show the unavailable state.
2. **Never present cached data as live.** Every live figure carries its fetch time and freshness label.
3. **Missing coverage is not zero.** Use `covered: false` and show "No data".
4. **Snapshots are not journeys.** Don't describe historical availability as trips, usage or demand.
5. **Distances are straight-line** unless a real routing source is added. Label them that way.
6. **No fabricated trust signals:** no invented testimonials, user counts or logos.
7. Keep the TfL and dataset attribution intact. See [DATA_ATTRIBUTION.md](DATA_ATTRIBUTION.md).

## Conventions

- **TypeScript strict.** Validate external data at the boundary (`lib/tfl/parse.ts`, `lib/historical/data.ts`) and add tests for any new parsing.
- **Server-only code** imports `server-only`. Secrets never use the `NEXT_PUBLIC_` prefix.
- **Design tokens** come from `app/globals.css`. Don't hard-code hex colours in components; see [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).
- **Icons:** use Hugeicons through `components/ui/icon.tsx`.
- **Brand assets** are generated. Change `lib/brand/geometry.ts`, then run `npm run brand:generate`. See [BRAND_GUIDELINES.md](BRAND_GUIDELINES.md).
- **Motion** must respect `prefers-reduced-motion`.
- **British English** in UI copy and docs.

## Commits

Use short, imperative subject lines (≤ 72 characters), with a body explaining *why* when the change isn't obvious. Keep generated assets and the source change that produced them in the same commit.

## What must never be committed

`.env*` files (except `.env.example`), API keys, raw datasets (`data/raw`, parquet or CSV dumps), private coursework or student information, and build output. `.gitignore` covers these; check `git status` before every commit anyway.
