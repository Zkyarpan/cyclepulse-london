"use client";

import {
  AlertCircleIcon,
  ArrowRight01Icon,
  Bicycle01Icon,
  Bookmark02Icon,
  FlashIcon,
  Location01Icon,
  MapsIcon,
  Refresh01Icon,
  SquareParkingIcon,
  Tick02Icon,
  WalkingIcon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { HourlyLineChart } from "@/components/charts/hourly-line-chart";
import { LiveStatus } from "@/components/live/live-status";
import { Icon } from "@/components/ui/icon";
import type { ResponseBlock, Suggestion } from "@/lib/agent/types";
import { availabilityLevel, LEVEL_CLASS } from "@/lib/availability";
import { formatDistance } from "@/lib/explore/distance";
import { formatDecimal, formatInt } from "@/lib/format";
import { saveCommute, useCommutes } from "@/lib/prefs/storage";
import { headlineReason, type Purpose, type ScoredStation, type ScoreWeights } from "@/lib/recommend/engine";
import { cn } from "@/lib/utils";

export interface BlockActions {
  send: (prompt: string) => void;
  retry: () => void;
  /** Focus this answer (optionally one station) on the context map. */
  showOnMap: (stationId?: string) => void;
}

export function Block({ block, actions }: { block: ResponseBlock; actions: BlockActions }) {
  switch (block.type) {
    case "text":
      return <p className="text-body text-ink">{block.text}</p>;
    case "recommendations":
      return <Recommendations block={block} actions={actions} />;
    case "journey":
      return <Journey block={block} actions={actions} />;
    case "explanation":
      return <Explanation block={block} />;
    case "station":
      return <StationCard block={block} actions={actions} />;
    case "history":
      return <History block={block} />;
    case "suggestions":
      return <Chips items={block.items} onPick={actions.send} />;
    case "clarify":
      return (
        <div className="space-y-3">
          <p className="text-body text-ink">{block.message}</p>
          <Chips items={block.options} onPick={actions.send} />
        </div>
      );
    case "error":
      return (
        <div role="alert" className="flex gap-3 rounded-2xl bg-out-wash px-4 py-3 text-ui text-ink ring-1 ring-out/20">
          <Icon icon={AlertCircleIcon} className="mt-0.5 size-5 text-out-ink" />
          <div className="flex-1">
            <p>{block.message}</p>
            {block.retryable && (
              <button type="button" onClick={actions.retry} className="mt-2 inline-flex items-center gap-1.5 text-caption font-semibold text-ink underline-offset-2 hover:underline">
                <Icon icon={Refresh01Icon} className="size-3.5" />
                Try again
              </button>
            )}
          </div>
        </div>
      );
  }
}

// ── Shared pieces ───────────────────────────────────────────────────────────

function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn("overflow-hidden rounded-2xl bg-n-0 ring-1 ring-n-200", className)}>{children}</section>;
}

function Chips({ items, onPick }: { items: Suggestion[]; onPick: (prompt: string) => void }) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Suggested next steps">
      {items.map((s) => (
        <li key={s.prompt}>
          <button
            type="button"
            onClick={() => onPick(s.prompt)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-n-200 bg-n-0 px-3.5 text-caption font-semibold text-n-700 transition-colors hover:border-forest hover:text-ink"
          >
            {s.label}
            <Icon icon={ArrowRight01Icon} className="size-3.5 text-n-400" />
          </button>
        </li>
      ))}
    </ul>
  );
}

const noun = (purpose: Purpose, ebike: boolean, n: number) => {
  const base = purpose === "return" ? "free dock" : ebike ? "e-bike" : "bike";
  return `${base}${n === 1 ? "" : "s"}`;
};

function ScoreMeter({ score }: { score: number }) {
  return (
    <span className="flex items-center gap-2" title="Match score: a heuristic ranking, not a probability">
      <span className="relative h-1.5 w-14 overflow-hidden rounded-full bg-n-150" aria-hidden>
        <span className="absolute inset-y-0 left-0 rounded-full bg-forest" style={{ width: `${score}%` }} />
      </span>
      <span className="num text-caption font-semibold text-ink">
        {score}
        <span className="sr-only"> out of 100 match score</span>
      </span>
    </span>
  );
}

export function ScoreBreakdown({ item, weights }: { item: ScoredStation; weights?: ScoreWeights }) {
  return (
    <div className="space-y-2.5">
      <table className="w-full text-left text-caption">
        <caption className="sr-only">Score components for {item.station.name}</caption>
        <thead className="text-n-500">
          <tr>
            <th scope="col" className="pb-1.5 font-medium">Component</th>
            <th scope="col" className="pb-1.5 font-medium">Value</th>
            <th scope="col" className="pb-1.5 text-right font-medium">Weight</th>
            <th scope="col" className="pb-1.5 text-right font-medium">Points</th>
          </tr>
        </thead>
        <tbody>
          {item.components.map((c) => (
            <tr key={c.key} className="border-t border-n-150 align-top">
              <th scope="row" className="py-2 pr-3 font-semibold text-ink">
                {c.label}
                <span className="block font-normal text-n-600">{c.reason}</span>
              </th>
              <td className="py-2 pr-3">
                <span className="flex items-center gap-2">
                  <span className="relative h-1.5 w-12 overflow-hidden rounded-full bg-n-150" aria-hidden>
                    <span className="absolute inset-y-0 left-0 rounded-full bg-green" style={{ width: `${c.value * 100}%` }} />
                  </span>
                  <span className="num">{formatDecimal(c.value, 2)}</span>
                </span>
              </td>
              <td className="num py-2 text-right">{Math.round(c.weight * 100)}%</td>
              <td className="num py-2 text-right font-semibold text-ink">{formatDecimal(c.value * c.weight * 100, 1)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-n-200">
            <th scope="row" colSpan={3} className="pt-2 font-semibold text-ink">
              Match score
            </th>
            <td className="num pt-2 text-right text-ui font-semibold text-ink">{item.score}</td>
          </tr>
        </tfoot>
      </table>
      <p className="text-micro tracking-normal text-n-500">
        Score = Σ value × weight, scaled to 100. It ranks options; it is not the probability that a bike or dock will be there.
        {weights && " Weights can be changed in Settings."}
      </p>
    </div>
  );
}

function StationRow({
  item,
  rank,
  purpose,
  ebike,
  actions,
  compact = false,
}: {
  item: ScoredStation;
  rank: string;
  purpose: Purpose;
  ebike: boolean;
  actions: BlockActions;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const level = availabilityLevel(item.count);
  return (
    <li className="px-4 py-3">
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className={cn(
            "num mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-caption font-bold",
            rank === "1" || rank === "P" || rank === "R" ? "bg-forest text-on-accent" : "bg-n-100 text-n-700",
          )}
        >
          {rank}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-ui font-semibold text-ink">{item.station.name}</p>
          <p className="truncate text-caption text-n-500">
            {item.station.area || "London"} · {formatDistance(item.distance)} · straight line
          </p>
          {!compact && <p className="mt-1 text-caption text-n-600">{headlineReason(item)}</p>}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className={cn("num text-h3 leading-none", LEVEL_CLASS[level].ink)}>
            {item.count}
            <span className="sr-only"> {noun(purpose, ebike, item.count)}</span>
          </span>
          <span className="text-micro tracking-normal text-n-500" aria-hidden>
            {noun(purpose, ebike, item.count)}
          </span>
        </div>
      </div>
      {!compact && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 pl-10">
          <ScoreMeter score={item.score} />
          <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="text-caption font-semibold text-ink underline-offset-2 hover:underline">
            {open ? "Hide reasons" : "Why?"}
          </button>
          <button type="button" onClick={() => actions.showOnMap(item.station.id)} className="text-caption font-semibold text-ink underline-offset-2 hover:underline">
            Show on map
          </button>
          <Link href={`/explore?station=${encodeURIComponent(item.station.id)}`} className="text-caption font-semibold text-ink underline-offset-2 hover:underline">
            Open in Explore
          </Link>
        </div>
      )}
      {open && (
        <div className="mt-3 ml-10 rounded-xl bg-n-50 p-3 ring-1 ring-n-150">
          <ScoreBreakdown item={item} />
        </div>
      )}
    </li>
  );
}

function Footer({ fetchedAt, onRefresh, children }: { fetchedAt: string; onRefresh: () => void; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-n-150 bg-n-25 px-4 py-2.5">
      <LiveStatus fetchedAt={fetchedAt} onRefresh={onRefresh} />
      {children && <span className="text-caption text-n-500">{children}</span>}
    </div>
  );
}

// ── Recommendations ─────────────────────────────────────────────────────────

function Recommendations({ block, actions }: { block: Extract<ResponseBlock, { type: "recommendations" }>; actions: BlockActions }) {
  const { purpose, ebike, origin, result } = block;
  const title = purpose === "pickup" ? `Where to pick up ${ebike ? "an e-bike" : "a bike"}` : "Where to return your bike";
  return (
    <Card>
      <header className="flex items-start justify-between gap-3 px-4 pt-4 pb-2">
        <div>
          <p className="eyebrow text-n-500">{purpose === "pickup" ? "Pickup" : "Return"} · ranked by match score</p>
          <h3 className="mt-1 text-ui font-semibold text-ink">
            {title} near {origin.source === "device" ? "your location" : origin.label}
          </h3>
          {origin.source === "device" && <p className="mt-0.5 text-caption text-n-500">Location read once on this device (±{Math.round(origin.accuracy ?? 0)} m). Not stored or sent.</p>}
        </div>
        <button type="button" onClick={() => actions.showOnMap()} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-caption font-semibold text-ink hover:bg-n-100">
          <Icon icon={MapsIcon} className="size-4" />
          Map
        </button>
      </header>
      <ol className="divide-y divide-n-150">
        {result.items.map((item, i) => (
          <StationRow key={item.station.id} item={item} rank={String(i + 1)} purpose={purpose} ebike={ebike} actions={actions} />
        ))}
      </ol>
      <Footer fetchedAt={block.fetchedAt} onRefresh={actions.retry}>
        {result.considered} candidates within {formatDistance(result.radiusM)}
      </Footer>
    </Card>
  );
}

// ── Journey ─────────────────────────────────────────────────────────────────

function Stage({ icon, title, detail, emphasis, last }: { icon: IconSvgElement; title: string; detail: ReactNode; emphasis?: ReactNode; last?: boolean }) {
  return (
    <li className="relative flex gap-3 pb-4 last:pb-0">
      {!last && <span aria-hidden className="absolute top-8 bottom-0 left-[15px] w-px bg-n-200" />}
      <span className="relative grid size-8 shrink-0 place-items-center rounded-full bg-n-100 text-n-700 ring-4 ring-n-0">
        <Icon icon={icon} className="size-4" />
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <p className="text-ui font-semibold text-ink">{title}</p>
        <p className="text-caption text-n-600">{detail}</p>
      </div>
      {emphasis && <div className="shrink-0 pt-1">{emphasis}</div>}
    </li>
  );
}

function Journey({ block, actions }: { block: Extract<ResponseBlock, { type: "journey" }>; actions: BlockActions }) {
  const { origin, destination, pickup, dropoff, legs } = block;
  const commutes = useCommutes();
  const alreadySaved = commutes.some((c) => c.from.label === origin.label && c.to.label === destination.label);
  const [saved, setSaved] = useState(false);
  const canSave = origin.source !== "device";
  const lvlP = availabilityLevel(pickup.count);
  const lvlD = availabilityLevel(dropoff.count);
  const total = legs.reduce((s, l) => s + l.distance, 0);

  return (
    <Card>
      <header className="flex items-start justify-between gap-3 px-4 pt-4 pb-3">
        <div className="min-w-0">
          <p className="eyebrow text-n-500">Journey · pickup and return</p>
          <h3 className="mt-1 text-ui font-semibold text-ink">
            {origin.label} → {destination.label}
          </h3>
          <p className="mt-0.5 text-caption text-n-500">
            <span className="num">{formatDistance(total)}</span> in straight lines. No routing service is connected, so there are no journey times.
          </p>
        </div>
        <button type="button" onClick={() => actions.showOnMap()} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-caption font-semibold text-ink hover:bg-n-100">
          <Icon icon={MapsIcon} className="size-4" />
          Map
        </button>
      </header>
      <ol className="px-4 pb-4" aria-label="Journey steps">
        <Stage icon={WalkingIcon} title={`Walk to ${pickup.station.name}`} detail={`${formatDistance(legs[0].distance)} · straight line`} />
        <Stage
          icon={Bicycle01Icon}
          title="Collect a bike"
          detail={`${pickup.station.area || "London"} · match ${pickup.score}`}
          emphasis={
            <span className={cn("num text-ui font-semibold", LEVEL_CLASS[lvlP].ink)}>
              {pickup.count} {noun("pickup", false, pickup.count)}
            </span>
          }
        />
        <Stage icon={Bicycle01Icon} title={`Cycle to ${dropoff.station.name}`} detail={`${formatDistance(legs[1].distance)} · straight line`} />
        <Stage
          icon={SquareParkingIcon}
          title="Return the bike"
          detail={`${dropoff.station.area || "London"} · match ${dropoff.score}`}
          emphasis={
            <span className={cn("num text-ui font-semibold", LEVEL_CLASS[lvlD].ink)}>
              {dropoff.count} {noun("return", false, dropoff.count)}
            </span>
          }
        />
        <Stage icon={Location01Icon} title={`Walk to ${destination.label}`} detail={`${formatDistance(legs[2].distance)} · straight line`} last />
      </ol>

      <details className="group border-t border-n-150">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-caption font-semibold text-ink [&::-webkit-details-marker]:hidden">
          Backup stations ({block.pickupAlternatives.length} pickup · {block.dropoffAlternatives.length} return)
          <Icon icon={ArrowRight01Icon} className="size-4 text-n-400 transition-transform group-open:rotate-90" />
        </summary>
        <div className="grid gap-0 pb-2 sm:grid-cols-2">
          <ol aria-label="Pickup backups" className="divide-y divide-n-150">
            {block.pickupAlternatives.map((a) => (
              <StationRow key={a.station.id} item={a} rank="B" purpose="pickup" ebike={false} actions={actions} compact />
            ))}
          </ol>
          <ol aria-label="Return backups" className="divide-y divide-n-150">
            {block.dropoffAlternatives.map((a) => (
              <StationRow key={a.station.id} item={a} rank="B" purpose="return" ebike={false} actions={actions} compact />
            ))}
          </ol>
        </div>
      </details>

      <Footer fetchedAt={block.fetchedAt} onRefresh={actions.retry}>
        {canSave ? (
          <button
            type="button"
            disabled={alreadySaved || saved}
            onClick={() => {
              saveCommute({ name: `${origin.label} → ${destination.label}`, from: origin, to: destination });
              setSaved(true);
            }}
            className="inline-flex items-center gap-1.5 font-semibold text-ink disabled:text-n-500"
          >
            <Icon icon={alreadySaved || saved ? Tick02Icon : Bookmark02Icon} className="size-3.5" />
            {alreadySaved || saved ? "Saved in this browser" : "Save as commute"}
          </button>
        ) : (
          "Name a start place to save this as a commute"
        )}
      </Footer>
    </Card>
  );
}

// ── Explanation ─────────────────────────────────────────────────────────────

function Explanation({ block }: { block: Extract<ResponseBlock, { type: "explanation" }> }) {
  return (
    <Card className="p-4">
      <p className="eyebrow text-n-500">Why this {block.purpose === "pickup" ? "pickup" : "return"} station</p>
      <h3 className="mt-1 text-ui font-semibold text-ink">
        {block.item.station.name} scored {block.item.score} of 100
      </h3>
      <p className="mt-1 mb-3 text-caption text-n-600">
        Each component is normalised from 0 to 1 and weighted. Data from TfL at the time of the recommendation; ask again to re-check live counts.
      </p>
      <ScoreBreakdown item={block.item} weights={block.weights} />
      <Link href="/settings" className="mt-3 inline-flex items-center gap-1 text-caption font-semibold text-ink underline-offset-2 hover:underline">
        Adjust weights in Settings
        <Icon icon={ArrowRight01Icon} className="size-3.5" />
      </Link>
    </Card>
  );
}

// ── Station ─────────────────────────────────────────────────────────────────

function StationCard({ block, actions }: { block: Extract<ResponseBlock, { type: "station" }>; actions: BlockActions }) {
  const s = block.station;
  const stats: { label: string; value: number | null; icon: IconSvgElement }[] = [
    { label: "Bikes", value: s.bikes, icon: Bicycle01Icon },
    { label: "E-bikes", value: s.eBikes, icon: FlashIcon },
    { label: "Free docks", value: s.emptyDocks, icon: SquareParkingIcon },
  ];
  return (
    <Card>
      <header className="flex items-start justify-between gap-3 px-4 pt-4">
        <div>
          <p className="eyebrow text-n-500">{s.area || "London"}</p>
          <h3 className="mt-1 text-ui font-semibold text-ink">{s.name}</h3>
          {!s.operational && <p className="mt-1 text-caption text-out-ink">TfL lists this station as not in service.</p>}
        </div>
        <button type="button" onClick={() => actions.showOnMap(s.id)} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-caption font-semibold text-ink hover:bg-n-100">
          <Icon icon={MapsIcon} className="size-4" />
          Map
        </button>
      </header>
      <dl className="grid grid-cols-3 gap-2 p-4">
        {stats.map((st) => (
          <div key={st.label} className="rounded-xl bg-n-50 px-3 py-2.5 ring-1 ring-n-150">
            <dt className="flex items-center gap-1 text-caption font-semibold text-n-600">
              <Icon icon={st.icon} className="size-3.5" />
              {st.label}
            </dt>
            <dd className="num mt-1 text-stat text-ink">{st.value ?? "–"}</dd>
          </div>
        ))}
      </dl>
      {block.history && (
        <p className="mx-4 mb-4 rounded-xl bg-historical-wash px-3 py-2.5 text-caption text-n-700 ring-1 ring-historical/15">
          <span className="font-semibold text-ink">Historical sample (May 2022):</span> no bikes in{" "}
          <span className="num">{formatDecimal(block.history.emptyRatePercent, 1)}%</span> of{" "}
          <span className="num">{formatInt(block.history.sampleCount)}</span> snapshots. A short past sample, not a forecast.
        </p>
      )}
      <Footer fetchedAt={block.fetchedAt} onRefresh={actions.retry} />
    </Card>
  );
}

// ── History ─────────────────────────────────────────────────────────────────

function Caveat({ data }: { data: Extract<ResponseBlock, { type: "history" }>["data"] }) {
  return (
    <p className="rounded-xl bg-historical-wash px-3 py-2.5 text-caption text-n-700 ring-1 ring-historical/15">
      <span className="font-semibold text-ink">Limited sample: {data.coverage.label}.</span> {formatInt(data.totalObservations)} availability snapshots
      of {formatInt(data.uniqueStations)} stations. Snapshots aren’t journeys or demand, and a few days in 2022 can’t predict today.
    </p>
  );
}

function History({ block }: { block: Extract<ResponseBlock, { type: "history" }> }) {
  const { data } = block;
  if (block.view === "patterns") {
    const series = data.hourly.map((h) => ({ hour: h.hour, value: h.covered ? h.avgBikes : null, sampleCount: h.covered ? h.sampleCount : null }));
    const values = series.flatMap((d) => (d.value === null ? [] : [d.value]));
    const lo = Math.floor(Math.min(...values) * 2) / 2 - 0.5;
    const hi = Math.ceil(Math.max(...values) * 2) / 2;
    const ticks: number[] = [];
    for (let t = lo; t <= hi + 1e-9; t += 0.5) ticks.push(Number(t.toFixed(1)));
    return (
      <Card className="space-y-3 p-4">
        <div>
          <p className="eyebrow text-historical">Historical · not live</p>
          <h3 className="mt-1 text-ui font-semibold text-ink">Average bikes per station, by hour (UTC)</h3>
        </div>
        <HourlyLineChart data={series} label="Average bikes docked per station by hour of day, May 2022 sample" unit="bikes" yDomain={[lo, hi]} yTicks={ticks} />
        <ul className="flex flex-wrap gap-1.5" aria-label="Weekday coverage">
          {data.weekdays.map((d) => (
            <li
              key={d.day}
              className={cn(
                "num rounded-md px-2 py-1 text-micro tracking-normal",
                d.coverage === "full" ? "bg-historical-wash text-ink" : d.coverage === "partial" ? "bg-n-100 text-n-700" : "border border-dashed border-n-300 text-n-500",
              )}
            >
              {d.day} · {d.coverage === "missing" ? "no data" : d.coverage}
            </li>
          ))}
        </ul>
        <Caveat data={data} />
      </Card>
    );
  }
  return (
    <Card>
      <header className="px-4 pt-4 pb-2">
        <p className="eyebrow text-historical">Historical · not live</p>
        <h3 className="mt-1 text-ui font-semibold text-ink">Stations most often without bikes in the sample</h3>
        <p className="mt-0.5 text-caption text-n-500">Share of each station’s snapshots with zero bikes. Only stations with {data.minSamplesForRanking}+ snapshots are ranked.</p>
      </header>
      <div className="overflow-x-auto px-4">
        <table className="w-full text-left text-caption">
          <thead className="text-n-500">
            <tr>
              <th scope="col" className="py-2 font-medium">Station</th>
              <th scope="col" className="py-2 text-right font-medium">Empty</th>
              <th scope="col" className="hidden py-2 text-right font-medium sm:table-cell">Snapshots</th>
              <th scope="col" className="py-2 text-right font-medium">Bikes now</th>
            </tr>
          </thead>
          <tbody>
            {data.frequentlyEmpty.map((f) => {
              const live = block.live?.[f.id];
              return (
                <tr key={f.id} className="border-t border-n-150">
                  <th scope="row" className="py-2 pr-3 font-semibold text-ink">
                    {live ? live.name : f.id}
                    {block.live && !live && <span className="block font-normal text-n-500">Not in today’s live feed</span>}
                  </th>
                  <td className="num py-2 text-right">{formatDecimal(f.emptyRatePercent, 1)}%</td>
                  <td className="num hidden py-2 text-right text-n-600 sm:table-cell">{formatInt(f.sampleCount)}</td>
                  <td className="num py-2 text-right">{live ? (live.operational ? live.bikes : "closed") : block.live ? "–" : "unavailable"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="p-4">
        <Caveat data={data} />
      </div>
    </Card>
  );
}
