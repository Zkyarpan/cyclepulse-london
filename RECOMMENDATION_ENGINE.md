# Recommendation engine (Journey Confidence)

`lib/recommend/engine.ts` ranks docking stations for picking up a bike or returning one. It is a **transparent heuristic**: a weighted sum of normalised components. **The score is not a probability**. It orders options; it does not predict whether a bike will still be there. The UI calls it a "match score" and shows every component on request.

## Inputs

| Input | Source |
|---|---|
| Station counts, capacity, operational flag | Live TfL BikePoint data, as fetched for this request |
| Origin | Device location, TfL place search, a docking-station name, or a saved commute |
| Purpose | `pickup` (count bikes, or e-bikes when asked) or `return` (count free docks) |
| Weights, initial radius | User preferences (Settings), defaults below |
| Fetch time | The `fetchedAt` of the TfL response |

## Candidate selection

1. Only **operational** stations (not locked, installed) are considered.
2. A station must have at least **1** usable bike or dock (**4** when the request asks for "more bikes"). Stations with unknown e-bike counts are excluded from e-bike searches rather than treated as zero.
3. Candidates within the initial radius (default **800 m**, configurable 300–2,000 m). If fewer than three qualify, the radius widens once to **2 km**, and the answer reports the radius used.
4. "Show alternatives" excludes the previous top pick.

## Components

Each component is normalised to 0–1.

| Component | Formula | Default weight |
|---|---|---|
| Availability | `min(1, count / target)`; target 6, or 10 for "more bikes" | 40% |
| Proximity | `max(0, 1 − distance / radius)`; straight-line (haversine) distance | 35% |
| Backups | `min(1, backups / 3)`; backups are other usable stations with 2+ within 300 m | 15% |
| Freshness | 1 if TfL data is live (< 5 min), 0.5 if delayed, 0 if over 15 min | 10% |

`score = round(100 × Σ value × weight)`, with weights normalised to sum to 1. Negative weights, or all-zero weights, are rejected (`RangeError`); Settings prevents setting all four to zero. Ties are broken by distance. The top five are returned.

## Guarantees

- **No invented journeys or times.** Distances are straight lines and are always labelled so. Walking and cycling durations are not shown, because no verified routing service is connected. A future integration (for example TfL Journey Planner) may add durations only from that service's responses.
- **No forecasting.** Scores use current counts only. The May 2022 historical sample is shown separately, labelled as historical, and never feeds the score.
- **Explainable.** Every ranked item carries its components, each with value, weight and a plain-language reason ("28 bikes now", "90 m away in a straight line"). The "Why?" view and the explanation card render these directly.
- **Freshness is visible.** Answers show when TfL data was fetched, and the run is marked stale after 5 minutes.

## Tests

`lib/agent/agent.test.ts` covers the engine: empty and closed stations are never recommended; a well-stocked station slightly further away beats a nearly empty one next door; component weights sum to 1; stale data scores lower and says so; returns use free docks; invalid weights throw.
