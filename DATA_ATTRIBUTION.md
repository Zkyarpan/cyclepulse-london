# Data attribution

CyclePulse uses two open data sources. **Software licensing and dataset licensing are separate.** This file covers data only; the software licence is still to be decided (see README).

> This document records what each source's own terms say. It is not legal advice. Licensing decisions taken for the first public release are recorded under each source.

## 1. Transport for London: BikePoint (live)

- **Endpoints:** `https://api.tfl.gov.uk/BikePoint` (live availability) and `https://api.tfl.gov.uk/StopPoint/Search/{query}` (resolving place names the agent is asked about, such as "London Bridge"). Both are TfL Unified API, called only by the CyclePulse server.
- **Terms:** TfL's transport data service licence, which is based on the Open Government Licence v2.0 with TfL-specific amendments: <https://tfl.gov.uk/corporate/terms-and-conditions/transport-data-service>. Checked 3 December 2026.
- **Required attribution** (shown in full by `components/os/data-credits.tsx` at the foot of every workspace page and the privacy page; the Agent and Explore views carry "Powered by TfL Open Data", linked to the full notice, and the map attribution control repeats it):

  > Powered by TfL Open Data
  >
  > Contains OS data © Crown copyright and database rights 2016 and Geomni UK Map data © and database rights [2019]

- **Non-endorsement:** the licence grants no right to imply official status or TfL endorsement. CyclePulse states that it is independent and not affiliated with or endorsed by TfL, and uses no TfL logos or roundels.
- **Test fixture:** `tests/fixtures/bikepoint-sample.json` holds two trimmed BikePoint records captured from the live API for unit tests. They are covered by the same attribution.

## 2. london-cycles dataset (historical)

- **Dataset:** [`feregrino/london-cycles`](https://huggingface.co/datasets/feregrino/london-cycles) on Hugging Face, published by user `feregrino`. Collection code: [`fferegrino/london-cycles-db`](https://github.com/fferegrino/london-cycles-db).
- **Licence declared on the dataset card:** `cc-by-sa-3.0` (Creative Commons Attribution-ShareAlike 3.0). Checked 3 December 2026.
- **Upstream:** the dataset is itself derived from the TfL BikePoint API, so TfL's attribution applies to it as well.
- **What CyclePulse redistributes:** only aggregated summaries in `data/historical/*.json` (network, hourly, weekday and per-station means and rates), produced by a PySpark job from revision `9c3fb2f6eea7db267780cbf2be51c81c44150c76`. No raw rows are committed.
- **Attribution in the product:** the credits footer (`components/os/data-credits.tsx`) on every workspace page and the privacy page, and the README. It names the dataset and author, links the licence, notes that CyclePulse's summaries are adapted from it, and states that they are shared under the same licence.

### Licensing decisions for the V1 release (3 December 2026)

1. **ShareAlike: applied.** CC BY-SA 3.0 §4(b) requires adaptations to be shared under the same licence. Treating the aggregated summaries as an adaptation is the cautious reading, so `data/historical/LICENSE.md` marks the summaries as CC BY-SA 3.0, records what was changed and repeats the upstream attribution. This covers the data files only, not the source code.
2. **TfL terms alignment: not a blocker.** The dataset publisher chose CC BY-SA; CyclePulse has not verified that choice independently. CyclePulse also carries TfL's own required attribution wherever the historical data appears, so it meets the TfL licence directly and does not rely on the dataset's licence for the TfL-derived content.

## 3. Base map (Explore)

The interactive map on `/explore` uses vector tiles, fonts and sprites from **[OpenFreeMap](https://openfreemap.org)** (Positron style), built from **[OpenStreetMap](https://www.openstreetmap.org/copyright)** data via the **OpenMapTiles** schema.

- **Map data:** © OpenStreetMap contributors, available under the Open Database Licence (ODbL).
- **Tiles and style:** OpenFreeMap, free to use with attribution; no API key, account or cookies.
- **On screen:** the map's attribution control shows "Powered by TfL Open Data | OpenFreeMap © OpenMapTiles Data from OpenStreetMap", with links. It must not be removed or hidden by other UI.
- **Rendering:** MapLibre GL JS 6.20 (BSD-3-Clause). Its worker file is copied from `node_modules` into `public/vendor/` at build time and isn't committed.
- **Requests:** the browser fetches tiles directly from `tiles.openfreemap.org`. No user data is sent beyond what any tile request carries (IP address, map area being viewed). The rider's location is never sent there.

## 4. Fonts, icons and libraries

| Asset | Source | Licence |
|---|---|---|
| Manrope | Google Fonts via `next/font` (self-hosted at build) | SIL Open Font License 1.1 |
| Geist Mono | Google Fonts via `next/font` | SIL Open Font License 1.1 |
| Hugeicons free set | `@hugeicons/core-free-icons` | MIT |
| shadcn/ui, Magic UI components | Copied into `components/ui` | MIT |
| MapLibre GL JS | `maplibre-gl` | BSD-3-Clause |

`@fontsource/manrope` is used only at development time, by `scripts/generate-brand-assets.mts`, to outline the wordmark. The outlined paths are part of the CyclePulse logo files.

## 5. Original assets

The CyclePulse name, logomark, wordmark lockups, icons and Open Graph image were created for this project. They are generated from `lib/brand/geometry.ts`. The Open Graph image plots real docking-station **locations** (not availability) fetched from the TfL BikePoint API when it is generated, and carries the line "Powered by TfL Open Data". The Thames line in the network views is a hand-placed, stylised approximation, not survey data.
