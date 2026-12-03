import type { Metadata } from "next";
import type { ReactNode } from "react";

import { PageFrame } from "@/components/agent/page-frame";
import { HistoricalPatterns } from "@/components/intelligence/historical-patterns";
import { LiveHealth } from "@/components/intelligence/live-health";
import { Pipeline } from "@/components/intelligence/pipeline";
import { coverageLabel, historicalMetadata } from "@/lib/historical/data";
import { buildHistorySummary } from "@/lib/historical/summary";
import { formatInt } from "@/lib/format";
import { DEFAULT_WEIGHTS } from "@/lib/recommend/engine";

export const metadata: Metadata = {
  title: "Intelligence",
  description: "Live TfL feed health, the historical sample's coverage, the data pipeline and how CyclePulse ranks stations.",
};

function Section({ id, eyebrow, title, intro, children }: { id: string; eyebrow: string; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-4">
      <div className="max-w-3xl">
        <p className="eyebrow text-n-500">{eyebrow}</p>
        <h2 id={id} className="mt-1 text-h3 text-ink">
          {title}
        </h2>
        {intro && <p className="mt-1.5 text-ui text-n-600">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

const pct = (n: number) => `${Math.round(n * 100)}%`;

export default function IntelligencePage() {
  const history = buildHistorySummary();
  const meta = historicalMetadata;
  const missing = history.weekdays.filter((d) => d.coverage === "missing").map((d) => d.day);
  const partial = history.weekdays.filter((d) => d.coverage === "partial").map((d) => d.day);

  return (
    <PageFrame title="Intelligence" description="What CyclePulse knows, where it comes from, and its limits" className="space-y-12">
      <Section id="live" eyebrow="Live" title="TfL BikePoint feed" intro="Checked from the payload this browser received. Refreshes every minute while the page is visible.">
        <LiveHealth />
      </Section>

      <Section
        id="historical"
        eyebrow="Historical · not live"
        title={`Sample coverage: ${coverageLabel()}`}
        intro="A short, fixed sample of station snapshots. Useful for rough context; not a forecast and not a measure of journeys or demand."
      >
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              ["Snapshots", formatInt(meta.totalObservations)],
              ["Stations", formatInt(meta.uniqueStations)],
              ["Days spanned", String(history.coverage.days)],
              ["Weekdays missing", missing.length ? missing.join(", ") : "None"],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="flex flex-col rounded-xl bg-n-0 p-3 ring-1 ring-n-200">
              <dt className="text-caption text-n-600">{label}</dt>
              <dd className={/\d/.test(value) ? "num order-first text-stat text-ink" : "order-first text-h3 text-ink"}>{value}</dd>
            </div>
          ))}
        </dl>
        <div className="max-w-3xl">
          <HistoricalPatterns data={history} />
        </div>
        <p className="max-w-3xl text-caption text-n-500">
          {partial.length > 0 && `${partial.join(", ")} ${partial.length === 1 ? "is" : "are"} only partly covered. `}
          Hours are UTC as exported (London was on BST, UTC+1). Dataset revision <code className="num">{meta.datasetRevision.slice(0, 12)}</code>, schema{" "}
          {meta.schemaVersion}.
        </p>
      </Section>

      <Section
        id="pipeline"
        eyebrow="Pipeline"
        title="Two pipelines, never mixed"
        intro="Live counts flow from TfL through a validating server cache. Historical context came from a one-off batch job whose outputs are committed as JSON; nothing in the historical path runs while you use the app."
      >
        <Pipeline />
        <p className="max-w-3xl text-caption text-n-500">
          The PySpark job lives outside this repository, so its intermediate stages (cleaning, storage format) aren’t shown here; only its validated JSON exports
          are part of CyclePulse.
        </p>
      </Section>

      <Section id="method" eyebrow="Method" title="How stations are ranked" intro="The Journey Confidence score orders candidates; it is a weighted heuristic, not a probability of finding a bike.">
        <div className="grid gap-3 md:grid-cols-2">
          {[
            ["Availability", DEFAULT_WEIGHTS.availability, "Bikes (or free docks for returns) against a target of six (ten for “more bikes”), capped at 1."],
            ["Proximity", DEFAULT_WEIGHTS.proximity, "Straight-line distance from the place you named, relative to the search radius."],
            ["Backups", DEFAULT_WEIGHTS.backups, "Other stations within 300 m with at least two available; full score at three."],
            ["Freshness", DEFAULT_WEIGHTS.freshness, "Live data scores 1, delayed 0.5, stale 0."],
          ].map(([name, w, text]) => (
            <div key={name as string} className="rounded-xl bg-n-0 p-4 ring-1 ring-n-200">
              <p className="flex items-baseline justify-between text-ui font-semibold text-ink">
                {name}
                <span className="num text-caption font-normal text-n-600">default {pct(w as number)}</span>
              </p>
              <p className="mt-1 text-caption text-n-600">{text}</p>
            </div>
          ))}
        </div>
        <ul className="max-w-3xl list-disc space-y-1.5 pl-5 text-caption text-n-600">
          <li>Weights are adjustable in Settings and normalised to 100%.</li>
          <li>Walking and cycling distances are straight lines. No ride or walk times are shown: CyclePulse has no verified routing service yet.</li>
          <li>No availability forecasts. Historical patterns are labelled as a 2022 sample and never fed into live scores.</li>
          <li>The agent is rules-based. There is no language model connected, so it can misread unusual phrasing; the activity log shows exactly what it did.</li>
        </ul>
      </Section>
    </PageFrame>
  );
}
