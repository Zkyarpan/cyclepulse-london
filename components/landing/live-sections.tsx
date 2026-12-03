import { Alert02Icon, ArrowRight02Icon } from "@hugeicons/core-free-icons";
import Link from "next/link";

import { NetworkPreview } from "@/components/landing/network-preview";
import { NETWORK_VB_H, NETWORK_VB_W } from "@/lib/geo/network-frame";
import { LiveStatus } from "@/components/live/live-status";
import { Icon } from "@/components/ui/icon";
import { NumberTicker } from "@/components/ui/number-ticker";
import { Skeleton } from "@/components/ui/skeleton";
import { formatInt } from "@/lib/format";
import { getLiveNetwork } from "@/lib/tfl/client";
import { toCompactStation } from "@/lib/tfl/compact";
import { packStations } from "@/lib/tfl/packed";
import type { Station } from "@/lib/tfl/types";
import { computeNetworkStats } from "@/lib/tfl/parse";
import { cn } from "@/lib/utils";

/* ── Live network preview ────────────────────────────────────────────────── */

/** Deterministic, central default selection: the open station nearest Waterloo. */
const DEFAULT_FOCUS = { lat: 51.5033, lon: -0.1137 };

function nearestOpenStation(stations: Station[]): Station | null {
  let best: Station | null = null;
  let bestD = Infinity;
  const k = Math.cos((DEFAULT_FOCUS.lat * Math.PI) / 180);
  for (const s of stations) {
    if (!s.installed || s.locked) continue;
    const d = (s.lat - DEFAULT_FOCUS.lat) ** 2 + ((s.lon - DEFAULT_FOCUS.lon) * k) ** 2;
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

export async function LivePreview() {
  const result = await getLiveNetwork();
  if (!result.ok) return <LiveUnavailable />;
  const { stations, fetchedAt } = result.data;
  const initial = nearestOpenStation(stations);
  return (
    <NetworkPreview
      packed={packStations(stations, NETWORK_VB_W, NETWORK_VB_H)}
      fetchedAt={fetchedAt}
      initial={initial ? toCompactStation(initial) : null}
    />
  );
}

export function LivePreviewSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl bg-n-0 shadow-lg" aria-busy aria-label="Loading live map">
      <div className="flex gap-2 border-b border-n-150 px-4 py-2.5">
        <Skeleton className="h-9 flex-1 sm:flex-none sm:basis-56" />
        <Skeleton className="h-9 w-48" />
      </div>
      {/* Same aspect ratio as the rendered map to avoid layout shift. */}
      <div className="relative aspect-[1000/656] bg-n-25">
        <div className="absolute inset-0 grid place-items-center">
          <span className="eyebrow text-n-500">Connecting to TfL…</span>
        </div>
      </div>
      <div className="flex items-center gap-6 border-t border-n-150 p-4">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-9 w-14" />
        <Skeleton className="h-9 w-14" />
      </div>
    </div>
  );
}

function LiveUnavailable() {
  return (
    <div className="flex aspect-[1000/760] flex-col items-center justify-center gap-4 rounded-2xl bg-n-0 p-8 text-center shadow-lg">
      <span className="grid size-11 place-items-center rounded-xl bg-low-wash text-low-ink">
        <Icon icon={Alert02Icon} className="size-5" />
      </span>
      <div className="max-w-sm">
        <h2 className="text-h3 text-ink">Live availability is unavailable right now</h2>
        <p className="mt-1.5 text-caption text-n-600">
          TfL’s BikePoint feed didn’t respond. We won’t show estimates in its place. Try again shortly, or explore historical
          patterns meanwhile.
        </p>
      </div>
      <Link href="/insights" className="inline-flex items-center gap-1 text-ui font-semibold text-forest hover:underline">
        View historical insights
        <Icon icon={ArrowRight02Icon} />
      </Link>
    </div>
  );
}

/* ── Live network statistics strip ───────────────────────────────────────── */

export async function LiveStats() {
  const result = await getLiveNetwork();
  if (!result.ok) {
    return (
      <p role="status" className="text-caption text-n-600">
        Live network statistics are temporarily unavailable from TfL.
      </p>
    );
  }
  const stats = computeNetworkStats(result.data.stations);

  const items = [
    {
      label: "Bikes available",
      value: stats.bikes,
      note: stats.eBikes !== null ? `incl. ${formatInt(stats.eBikes)} e-bikes` : "standard and e-bikes",
    },
    { label: "Free docks", value: stats.emptyDocks, note: `of ${formatInt(stats.totalDocks)} docks` },
    {
      label: "Stations open",
      value: stats.operationalStations,
      note:
        stats.stationCount > stats.operationalStations
          ? `${formatInt(stats.stationCount - stats.operationalStations)} closed`
          : "all reporting open",
    },
    {
      label: "Stations without bikes",
      value: stats.stationsWithoutBikes,
      note: `${formatInt(stats.stationsWithoutDocks)} without free docks`,
    },
  ];

  return (
    <section aria-labelledby="live-stats-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="live-stats-title" className="eyebrow text-n-500">
          London cycle hire network, right now
        </h2>
        <LiveStatus fetchedAt={result.data.fetchedAt} />
      </div>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-n-200 ring-1 ring-n-200 lg:grid-cols-4">
        {items.map((it, i) => (
          <div key={it.label} className="flex flex-col gap-1 bg-n-0 p-4 sm:p-5">
            <dt className="text-caption font-medium text-n-600">{it.label}</dt>
            <dd className="order-first">
              <NumberTicker value={it.value} className={cn("text-stat font-medium text-ink", i === 0 && "text-forest")} />
            </dd>
            <dd className="text-caption text-n-500">{it.note}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function LiveStatsSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy aria-label="Loading live statistics">
      <Skeleton className="h-4 w-64" />
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-n-200 ring-1 ring-n-200 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2 bg-n-0 p-4 sm:p-5">
            <Skeleton className="h-9 w-24" />
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3.5 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}
