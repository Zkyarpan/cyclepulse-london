import { ArrowUpRight01Icon } from "@hugeicons/core-free-icons";

import { Icon } from "@/components/ui/icon";
import { coverageLabel, historicalMetadata } from "@/lib/historical/data";
import { formatInt } from "@/lib/format";

function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-medium text-forest hover:underline">
      {children}
      <Icon icon={ArrowUpRight01Icon} className="size-3.5" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

export function DataSection() {
  const limits = [
    "Live counts come straight from TfL and can lag the street by a few minutes.",
    `Historical figures cover ${coverageLabel()} only. Wednesday is a partial day, and Thursday to Saturday are not in the sample.`,
    "Snapshots record availability, not journeys, so they can’t measure demand or trip volumes.",
    "Distances shown in the app are straight-line, not walking routes.",
  ];

  return (
    <section id="data" aria-labelledby="data-title" className="border-t border-n-200 bg-canvas py-[var(--cp-section)]">
      <div className="container-page grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <p className="eyebrow text-green-ink">Data</p>
          <h2 id="data-title" className="mt-3 text-h2 text-ink">
            Open data, clearly sourced.
          </h2>
          <p className="mt-4 text-body text-n-600">
            CyclePulse never fills gaps with estimates. If a source is unavailable, the interface says so.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
          <article className="rounded-2xl bg-n-0 p-6 shadow-sm">
            <p className="eyebrow text-green-ink">Live</p>
            <h3 className="mt-2 text-h3 text-ink">TfL Unified API: BikePoint</h3>
            <p className="mt-2 text-caption text-n-600">
              Bikes, e-bikes, free docks and total docks for every station, fetched by our server and shared through a 60-second
              cache. Powered by TfL Open Data. Contains OS data © Crown copyright and database rights 2016 and Geomni UK Map
              data © and database rights [2019].
            </p>
            <p className="mt-3 text-caption">
              <ExternalLink href="https://tfl.gov.uk/info-for/open-data-users/">TfL open data terms</ExternalLink>
            </p>
          </article>

          <article className="rounded-2xl bg-n-0 p-6 shadow-sm">
            <p className="eyebrow text-historical">Historical</p>
            <h3 className="mt-2 text-h3 text-ink">london-cycles (Hugging Face)</h3>
            <p className="mt-2 text-caption text-n-600">
              15-minute BikePoint snapshots published by Hugging Face user feregrino under CC BY-SA 3.0. CyclePulse aggregated{" "}
              <span className="num">{formatInt(historicalMetadata.totalObservations)}</span> observations from revision{" "}
              <code className="num rounded bg-n-100 px-1 text-[0.85em]">{historicalMetadata.datasetRevision.slice(0, 7)}</code> with
              PySpark.
            </p>
            <p className="mt-3 text-caption">
              <ExternalLink href="https://huggingface.co/datasets/feregrino/london-cycles">Dataset card</ExternalLink>
            </p>
          </article>

          <article className="rounded-2xl bg-n-0 p-6 shadow-sm sm:col-span-2">
            <h3 className="text-ui font-semibold text-ink">Known limitations</h3>
            <ul className="mt-3 grid gap-2 text-caption text-n-600 sm:grid-cols-2">
              {limits.map((l) => (
                <li key={l} className="flex gap-2">
                  <span className="mt-1.5 size-1 shrink-0 rounded-full bg-n-400" aria-hidden />
                  {l}
                </li>
              ))}
            </ul>
          </article>
        </div>
      </div>
    </section>
  );
}
