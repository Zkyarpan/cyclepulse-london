# CyclePulse design system

Light-first, calm and spatial. Tokens live in [`app/globals.css`](app/globals.css). Brand rules are in [BRAND_GUIDELINES.md](BRAND_GUIDELINES.md).

## Principles

1. **The answer first.** The number a rider needs (bikes or free docks) is the largest thing on screen. Everything else recedes.
2. **Honest by construction.** Every live value carries its time. Historical values carry their window. Missing data is shown as missing.
3. **Quiet surfaces, one accent.** Neutral canvas, forest ink and green status. Lime is a rare brand accent, used only on forest.
4. **Motion explains change.** Animate a value changing, a panel arriving or a selection moving. Never animate decoration on a loop, apart from the live dot and the brand loader, and never under reduced motion.

## Token layers

| Layer | Where | Example |
|---|---|---|
| Primitives | `:root` `--cp-*` | `--cp-forest`, `--cp-n-500`, `--cp-ease-out` |
| Semantic (shadcn) | `:root` | `--primary: var(--cp-forest)`, `--muted-foreground: var(--cp-n-600)` |
| Utilities | `@theme inline` | `bg-forest`, `text-n-600`, `text-h1`, `shadow-float`, `ease-spring` |

## Colour

### Brand

| Token | Hex | Use | Contrast on canvas |
|---|---|---|---|
| `forest` | `#123D30` | Primary buttons, headings accent, active nav | 11.35:1 |
| `green` | `#16A34A` | Fills and graphics only (status dots, markers) | 3.09:1 (not for text) |
| `green-ink` | `#15803D` | Green **text** on light | 4.71:1 |
| `lime` | `#C6F36B` | Accent on forest only (logo pulse, CTA on forest, selection) | 9.47:1 on forest |
| `canvas` | `#F7F8F5` | Page background | n/a |
| `ink` | `#111827` | Body text | 16.64:1 |

### Dark theme

Dark mode is **selected, not inverted**: `.dark` on `<html>` redefines the same tokens (`app/globals.css`), so components never branch on theme. The brand roles swap. Lime becomes the primary surface and accent text, and forest becomes the ink on it, so a `bg-forest text-on-accent` control reads lime-on-charcoal in dark and white-on-forest in light.

| Token | Light | Dark | Dark contrast on canvas `#0D1210` |
|---|---|---|---|
| `canvas` | `#F7F8F5` | `#0D1210` (charcoal) | n/a |
| `ink` | `#111827` | `#EDF2EE` | 16.7:1 |
| `forest` (primary surface, accent text) | `#123D30` | `#C6F36B` | 14.8:1 |
| `on-accent` (text on primary) | `#F7F8F5` | `#0D1210` | 14.8:1 on lime |
| `green-ink` | `#15803D` | `#4ADE80` | 10.9:1 |
| `n-500` (minimum text) | `#646C63` | `#8D9A93` | 6.5:1 (6.0:1 on cards) |
| `n-600` (secondary text) | `#4F574E` | `#A8B4AD` | 8.8:1 |
| `low-ink` | `#B45309` | `#FBBF24` | 11.3:1 |
| `out-ink` | `#B91C1C` | `#F87171` | 6.8:1 |
| `historical` | `#5B6B8C` | `#91A3C7` | 7.4:1 |

Map-specific tokens: `me` (the rider's location; `#2563EB` light, 4.85:1 on canvas; `#60A5FA` dark), `walk` (straight-line walking legs; historical blue-grey) and `mark-c` / `mark-pulse` (logo colours that follow the theme, used by `BrandMark tone="auto"`).

**Theme switching.** Light, Dark or System is stored in `localStorage` (`cp-theme`). An inline script in the root layout's `<head>` applies the class before first paint, so there is no flash, and `useResolvedTheme()` follows the system setting live. The map swaps base styles (OpenFreeMap Positron or Dark, re-tinted in `tuneBaseStyle`), and MapLibre's controls are restyled in CSS.

### Neutrals (green-tinted)

`n-0` `#FFFFFF` · `n-25` · `n-50` (= canvas) · `n-100` `#EFF1EC` · `n-150` · `n-200` `#DDE1D8` (hairlines) · `n-300` · `n-400` `#8A9188` (**icons only**, 3.04:1) · `n-500` `#646C63` (**minimum for text**, 5.09:1) · `n-600` `#4F574E` (secondary text, 7.02:1) · `n-700` · `n-800`.

### Availability (status)

| Level | Fill | Text (`*-ink`) | Wash | Rule |
|---|---|---|---|---|
| `ok` (4+) | `#16A34A` | `#15803D` | `#E8F5EC` | |
| `low` (1–3) | `#F59E0B` | `#B45309` (4.71:1) | `#FEF3C7` | Icons on amber fills use ink (8.26:1) |
| `out` (0) | `#DC2626` | `#B91C1C` (6.07:1) | `#FEE2E2` | White on red fill is 4.83:1 |
| `offline` | `n-400` | `n-600` | n/a | Closed or unknown |
| `historical` | `#5B6B8C` | `#5B6B8C` (5.02:1) | `#EEF1F7` | Anything from the May 2022 sample |

> The red token is named `out`, not `none`. Tailwind already defines `fill-none` and `bg-none`.

Status is **never colour alone**. Every use pairs it with a number, icon or label (legend, "No bikes", etc.).

## Typography

- **Manrope** (variable) for all UI, headings and body text. Headings use weight 650 with tight negative tracking.
- **Geist Mono** for numbers, times, IDs and eyebrows, through the `.num` utility (tabular figures) and `.eyebrow` (uppercase, +0.08em).

| Token | Size | Line height | Tracking | Use |
|---|---|---|---|---|
| `text-display` | clamp(2.75 → 5.25rem) | 0.98 | −0.045em | Landing hero only |
| `text-h1` | clamp(2.125 → 3.5rem) | 1.04 | −0.04em | Section titles |
| `text-h2` | clamp(1.75 → 2.625rem) | 1.08 | −0.035em | Sub-sections, empty states |
| `text-h3` | clamp(1.1875 → 1.375rem) | 1.25 | −0.02em | Card titles, metric values |
| `text-lead` | clamp(1.0625 → 1.25rem) | 1.55 | −0.012em | Intro paragraphs |
| `text-body` | 0.9375rem | 1.6 | −0.006em | Default |
| `text-ui` | 0.875rem | 1.35 | −0.006em | Buttons, nav, controls |
| `text-caption` | 0.8125rem | 1.45 | n/a | Metadata, notes |
| `text-micro` | 0.6875rem | 1.3 | +0.06em | Map labels, eyebrows |
| `text-stat` | clamp(1.75 → 2.5rem) | 1 | −0.04em | Key statistics (with `.num`) |

Headings use `text-wrap: balance`; paragraphs use `text-wrap: pretty`.

## Space, layout and radius

- 4px base grid (Tailwind spacing).
- `--cp-gutter` clamps from 16 to 32px; `--cp-section` clamps from 72 to 136px vertically; `--cp-container` is 76rem. Use `.container-page` for safe-area-aware horizontal padding.
- Shell: `--cp-nav-h` 60px, `--cp-rail-w` 72px, `--cp-tabbar-h` 64px. `.pt-safe` and `.pb-safe` apply iPhone safe-area insets; the viewport uses `viewport-fit=cover`.
- Radius is restrained: controls 8–10px (`rounded-lg`), cards 14–18px (`rounded-xl` / `rounded-2xl`), feature panels 24px (`rounded-3xl`). Pills are only for status chips.

## Elevation

`shadow-xs` (hairline lift) · `shadow-sm` (cards at rest) · `shadow-md` (hover, pipeline nodes) · `shadow-lg` (product preview) · `shadow-float` (map controls, tooltips). Shadows are tinted forest and kept low-opacity. No glassmorphism, except a light `backdrop-blur` on sticky bars and map overlays where content passes underneath.

## Motion

| Token | Value |
|---|---|
| `--cp-dur-instant` / `fast` / `base` / `slow` | 90 / 160 / 240 / 420 ms |
| `ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` |
| `ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` |
| `ease-spring` | `cubic-bezier(0.34, 1.36, 0.64, 1)` |

- `MotionConfig reducedMotion="user"` wraps the app, and a global CSS rule neutralises transitions under `prefers-reduced-motion`. Looping animations use `motion-safe:`, so they never start under reduced motion.
- **Number Ticker** (Magic UI, adapted) server-renders the real value and animates only *changes* (or a one-off count-up for below-the-fold stats). Screen readers get the final value.
- Press feedback: `active:scale-95` on icon buttons and `active:translate-y-px` on buttons.

## Components

| Component | File | Notes |
|---|---|---|
| `BrandLogo`, `BrandMark`, `BrandTile`, `BrandLoader` | `components/brand/brand-logo.tsx` | See brand guidelines |
| `Icon` | `components/ui/icon.tsx` | Hugeicons wrapper, decorative by default, 1.75 stroke |
| `LiveStatus` | `components/live/live-status.tsx` | Live, Delayed, Out of date or Offline, plus fetch time |
| `CommandPaletteProvider` / `useCommandPalette` | `components/command/command-palette.tsx` | ⌘K, Ctrl K or `/`; ranked station search |
| `SearchTrigger` | `components/command/search-trigger.tsx` | Field (desktop) or icon (mobile) |
| `OsShell` | `components/os/os-shell.tsx` | Expandable desktop rail (workspaces, search, theme); mobile tab bar with "More" sheet; safe areas |
| `ThemeControl` | `components/os/theme-control.tsx` | Light, Dark, System radio group; compact variant |
| `AgentWorkspace` | `components/agent/workspace.tsx` | Conversation, floating composer, resizable or collapsible context panel; full-screen map sheet on mobile |
| `Block` | `components/agent/blocks.tsx` | One renderer per agent response type (recommendations, journey, station, explanation, history, clarify, error) |
| `StepList`, `StatusPill` | `components/agent/activity-log.tsx` | Real tool calls with timings and attempts; run states |
| `ContextMap` | `components/agent/context-map.tsx` | Live stations under the answer's pins and straight-line legs |
| `PageFrame` | `components/agent/page-frame.tsx` | Header plus content plus `DataCredits` for non-conversational workspaces |
| `DataCredits` | `components/os/data-credits.tsx` | Required TfL notice, dataset credit, non-endorsement |
| `EmptyState` | `components/empty-state.tsx` | Branded empty, error and not-yet-built states |
| `HourlyLineChart` | `components/charts/hourly-line-chart.tsx` | Single series: crosshair, keyboard reading, table view |
| shadcn primitives | `components/ui/*` | Button, Command, Dialog, Sheet, Tooltip, Skeleton, Sonner, Input group |
| Magic UI | `components/ui/number-ticker.tsx`, `animated-beam.tsx` | Used selectively |

## Data visualisation rules

- One axis per chart, never dual axes.
- A single series needs no legend; the title names it. Text uses ink tokens, never the series colour.
- If the y-axis does not start at zero, say so next to the chart.
- Hover **and** keyboard reading (arrow keys), plus a "View as table" alternative.
- Axis labels keep a constant on-screen size as the SVG scales, and use fewer ticks below 420px.

## Accessibility checklist

- Skip link to `#main`, with landmarks for header, nav, main and footer.
- Visible focus: a 2px green outline with a 2px offset.
- Touch targets of at least 40px, and 48px in mobile menus and tab bars.
- `aria-live` on the station card and live status, plus `role="status"` on loaders.
- Keyboard: arrow keys move between stations on the network map and between hours on charts.
- All decorative SVG is `aria-hidden`; meaningful SVG has a role and a label.
