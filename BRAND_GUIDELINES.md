# CyclePulse brand guidelines

<p><img src="public/brand/cyclepulse-logo.svg" alt="CyclePulse logo" height="40" /></p>

## The mark

The CyclePulse symbol combines three ideas in one geometric form:

| Element | Geometry (32 × 32 grid) | Meaning |
|---|---|---|
| **C** | 280° arc, radius 10.5, centred at (16, 16), open to the right | The C of CyclePulse; a wheel in motion |
| **Pulse** | Leaves the inner wall of the C, spikes up and down once, then exits through the opening | Live data, a heartbeat for the city |
| **Dock** | A dot just outside the opening (r 2.6) | Where the signal lands: a docking point |

The pulse starts at the C's wall, so the two read as one continuous form. Leaving through the opening gives the mark forward movement, left to right, the way the eye reads.

All geometry lives in [`lib/brand/geometry.ts`](lib/brand/geometry.ts). Every asset is generated from it with `npm run brand:generate`. **Never hand-edit a generated asset.**

### Optical sizes

| Size | Use | Difference |
|---|---|---|
| **Full** (≥ 32px) | Everywhere by default | Two-spike pulse, 3.4 stroke |
| **Micro** (≤ 24px) | Favicons, tiny UI | Single peak, 5.2 stroke, larger dot. Stays legible at 16px. |

`<BrandMark size={…} />` picks the optical size automatically.

## Colour

| Variant | C | Pulse and dot | Background | File |
|---|---|---|---|---|
| **Brand** | Forest `#123D30` | Green `#16A34A` | Light surfaces | `cyclepulse-mark.svg`, `cyclepulse-logo.svg` |
| **Mono** | Ink `#111827` | Ink | Any light surface, print, single-colour | `*-mono.svg` (React: `tone="mono"` uses `currentColor`) |
| **Inverted** | Canvas `#F7F8F5` | Lime `#C6F36B` | Forest or other dark surfaces | `*-inverted.svg` |
| **App tile** | Canvas | Lime | Forest rounded square (radius 7.5/32) | `cyclepulse-app-icon.svg`, PWA and Apple icons |

**Lime is an accent, never a background.** It appears only on forest (logo pulse, the CTA button on the forest panel, text selection). On light surfaces lime fails contrast (1.2:1), so use green or forest instead.

## Lockups

| Lockup | Component | Where |
|---|---|---|
| Horizontal (mark + wordmark) | `<BrandLogo />` | Landing header, footer, 404, mobile menu |
| Compact (mark only) | `<BrandLogo variant="compact" />` / `<BrandMark />` | App rail, small spaces |
| App tile | `<BrandTile />` | Pipeline diagram, app-like contexts |
| Animated | `<BrandLoader />` / `<BrandMark animated />` | Route loading states (pulse draws on; static under reduced motion) |

**Wordmark:** "CyclePulse" in Manrope Bold, tracking −0.03em (−0.025em in the outlined SVG), set at 0.69× the mark height. Cap height equals 50% of the mark height and is optically centred. In React the wordmark is live text, for accessibility and crispness. The SVG files use outlined paths, so they render without the font.

### Clear space and minimum size

- Clear space is at least the dock dot's diameter × 2 on every side (about 16% of the mark height).
- Minimum sizes: mark 16px (micro), horizontal lockup 20px mark height.

### Don't

- Recolour the C and pulse in other hues, or apply gradients.
- Put the brand (forest/green) version on forest, or the inverted version on light surfaces.
- Rotate, stretch, outline or add shadows.
- Pair the mark with a Lucide or Hugeicons bicycle as a "logo". The icon set is for UI only.
- Use TfL roundels, Santander Cycles marks, or anything implying official status.

## Asset inventory

| Asset | Path | Notes |
|---|---|---|
| Logomark (brand, mono, inverted) | `public/brand/cyclepulse-mark*.svg` | |
| Horizontal logo (brand, mono, inverted) | `public/brand/cyclepulse-logo*.svg` | Outlined wordmark |
| App tile | `public/brand/cyclepulse-app-icon.svg` | |
| SVG favicon | `app/icon.svg` | Micro optical size on tile |
| ICO favicon | `app/favicon.ico` | 16, 32 and 48px |
| Apple touch icon | `app/apple-icon.png` | 180px, full-bleed (iOS applies its own mask) |
| PWA icons | `public/icons/icon-192.png`, `icon-512.png` | Rounded tile |
| Maskable icon | `public/icons/icon-maskable-512.png` | Mark inside the 80% safe zone |
| Open Graph / Twitter | `app/opengraph-image.png`, `app/twitter-image.png` | 1200 × 630; real station locations |
| Manifest | `app/manifest.ts` | Theme `#123D30`, background `#F7F8F5` (Android splash) |

## Voice

Plain, calm and specific. Lead with what the rider can do ("Find a bike", "Return a bike"). Use British English. Prefer numbers over adjectives. Never overclaim: say "snapshots", not "journeys"; "straight-line", not "walking"; "Delayed", not "Live", once data is old.
