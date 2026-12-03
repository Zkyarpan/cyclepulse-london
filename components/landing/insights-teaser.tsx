import { ArrowRight02Icon } from "@hugeicons/core-free-icons";
import Link from "next/link";

import { HourlyLineChart } from "@/components/charts/hourly-line-chart";
import { Icon } from "@/components/ui/icon";
import { NumberTicker } from "@/components/ui/number-ticker";
import { coverageLabel, historicalMetadata, historicalNetwork, hourlyPatterns } from "@/lib/historical/data";
import { formatInt } from "@/lib/format";

export function InsightsTeaser() {
  const data = hourlyPatterns.map((h) => ({
    hour: h.hour,
    value: h.covered ? h.avgBikes : null,
    sampleCount: h.covered ? h.sampleCount : null,
  }));
  const values = data.flatMap((d) => (d.value === null ? [] : [d.value]));
  const lo = Math.floor(Math.min(...values) * 2) / 2 - 0.5;
  const hi = Math.ceil(Math.max(...values) * 2) / 2;
  const ticks: number[] = [];
  for (let t = lo; t <= hi + 1e-9; t += 0.5) ticks.push(Number(t.toFixed(1)));

  const window = coverageLabel();

  return (
    <section aria-labelledby="insights-title" className="bg-n-0 py-[var(--cp-section)]">
      <div className="container-page grid gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          <p className="eyebrow text-historical">Historical insights</p>
          <h2 id="insights-title" className="mt-3 text-h1 text-ink">
            What {formatInt(historicalMetadata.totalObservations)} snapshots say about the network.
          </h2>
          <p className="mt-4 text-lead text-n-600">
            An Apache Spark pipeline aggregated station-level availability readings into hourly, weekday and per-station
            patterns.
          </p>

          <div className="mt-6 rounded-xl bg-historical-wash p-4 ring-1 ring-historical/15">
            <p className="text-ui font-semibold text-ink">Limited sample: {window}</p>
            <p className="mt-1 text-caption text-n-600">
              {formatInt(historicalMetadata.uniqueStations)} stations, captured every 15 minutes. These are availability
              snapshots, not journeys or demand, and a few days in May 2022 can’t describe every season.
            </p>
          </div>

          <dl className="mt-8 grid grid-cols-3 gap-4">
            <div className="flex flex-col">
              <dt className="mt-1.5 text-caption text-n-600">avg bikes per station</dt>
              <dd className="order-first text-stat font-medium text-ink">
                <NumberTicker value={historicalNetwork.avgBikes} decimalPlaces={1} countOnView startValue={0} />
              </dd>
            </div>
            <div className="flex flex-col">
              <dt className="mt-1.5 text-caption text-n-600">of snapshots with no bikes</dt>
              <dd className="order-first text-stat font-medium text-ink">
                <NumberTicker value={historicalNetwork.emptyRatePercent} decimalPlaces={1} countOnView />
                <span className="num text-h3 text-n-500">%</span>
              </dd>
            </div>
            <div className="flex flex-col">
              <dt className="mt-1.5 text-caption text-n-600">with no free docks</dt>
              <dd className="order-first text-stat font-medium text-ink">
                <NumberTicker value={historicalNetwork.fullRatePercent} decimalPlaces={1} countOnView />
                <span className="num text-h3 text-n-500">%</span>
              </dd>
            </div>
          </dl>

          <Link href="/insights" className="mt-8 inline-flex items-center gap-1.5 text-ui font-semibold text-forest hover:underline">
            Open insights
            <Icon icon={ArrowRight02Icon} />
          </Link>
        </div>

        <div className="lg:col-span-7">
          <div className="rounded-2xl bg-canvas p-5 ring-1 ring-n-150 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-ui font-semibold text-ink">Average bikes docked per station, by hour</h3>
              <span className="eyebrow text-historical">{window}</span>
            </div>
            <p className="mt-1 text-caption text-n-500">
              Hours in UTC (London was on BST, UTC+1). The y-axis starts at {ticks[0].toFixed(1)}, not zero, to show the
              daily swing.
            </p>
            <HourlyLineChart
              className="mt-4"
              data={data}
              label={`Average bikes docked per station by hour of day, ${window}`}
              unit="bikes per station"
              yDomain={[ticks[0], ticks[ticks.length - 1]]}
              yTicks={ticks}
            />
            <p className="mt-3 text-caption text-n-500">
              Overnight hours have fewer snapshots in the sample (as few as{" "}
              {formatInt(Math.min(...data.flatMap((d) => (d.sampleCount === null ? [] : [d.sampleCount]))))}).
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
