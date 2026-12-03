"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { LiveStatus, useNow } from "@/components/live/live-status";
import { formatAge, formatInt, formatLondonTime, freshnessOf } from "@/lib/format";
import type { CompactNetwork } from "@/lib/tfl/compact";
import { loadStations } from "@/lib/tfl/station-store";
import { cn } from "@/lib/utils";

type State = { status: "loading" } | { status: "ready"; data: CompactNetwork } | { status: "error"; message: string };

/**
 * Health of the live TfL feed as CyclePulse received it: counts, coverage and
 * the consistency checks we can actually run on the payload. No synthetic uptime.
 */
export function LiveHealth() {
  const [state, setState] = useState<State>({ status: "loading" });
  const now = useNow(15_000);

  const load = useCallback((fresh: boolean) => {
    loadStations({ fresh })
      .then((data) => setState({ status: "ready", data }))
      .catch((e: unknown) => setState({ status: "error", message: e instanceof Error ? e.message : "Request failed" }));
  }, []);

  useEffect(() => {
    load(false);
    const id = window.setInterval(() => document.visibilityState === "visible" && load(true), 60_000);
    return () => window.clearInterval(id);
  }, [load]);

  const stats = useMemo(() => {
    if (state.status !== "ready") return null;
    const all = state.data.stations;
    const open = all.filter((s) => s.operational);
    const reporting = all.filter((s) => s.reportedAt);
    const inconsistent = open.filter((s) => s.bikes + s.emptyDocks > s.totalDocks).length;
    return {
      total: all.length,
      open: open.length,
      closed: all.length - open.length,
      bikes: open.reduce((n, s) => n + s.bikes, 0),
      ebikes: open.reduce((n, s) => n + (s.eBikes ?? 0), 0),
      ebikeReported: all.filter((s) => s.eBikes !== null).length,
      docks: open.reduce((n, s) => n + s.emptyDocks, 0),
      empty: open.filter((s) => s.bikes === 0).length,
      full: open.filter((s) => s.emptyDocks === 0).length,
      reporting: reporting.length,
      inconsistent,
    };
  }, [state]);

  if (state.status === "loading") {
    return (
      <div className="grid gap-3 sm:grid-cols-3" aria-busy="true" aria-label="Loading live status">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-20 rounded-xl bg-n-100 motion-safe:animate-skeleton" />
        ))}
      </div>
    );
  }

  if (state.status === "error" || !stats) {
    return (
      <div className="rounded-2xl bg-out-wash p-4 ring-1 ring-out/20" role="alert">
        <p className="text-ui font-semibold text-out-ink">Live TfL data is unavailable right now</p>
        <p className="mt-1 text-caption text-n-700">
          CyclePulse couldn’t get a valid response from the TfL BikePoint feed ({state.status === "error" ? state.message : "no data"}). No counts are shown
          rather than old or estimated ones.
        </p>
        <button type="button" onClick={() => load(true)} className="mt-3 rounded-lg bg-n-0 px-3 py-1.5 text-caption font-semibold text-ink ring-1 ring-n-200">
          Try again
        </button>
      </div>
    );
  }

  const { data } = state;
  const age = now === null ? null : now - Date.parse(data.fetchedAt);
  const checks: { label: string; ok: boolean; detail: string }[] = [
    {
      label: "Response freshness",
      ok: age === null || freshnessOf(age) === "live",
      detail: age === null ? "Checking…" : `Fetched ${formatAge(age)} (${formatLondonTime(data.fetchedAt)})`,
    },
    {
      label: "Entries rejected by validation",
      ok: data.rejectedCount === 0,
      detail: data.rejectedCount === 0 ? "None: every TfL entry had an id, coordinates and counts" : `${data.rejectedCount} dropped (missing or invalid fields)`,
    },
    {
      label: "Counts within capacity",
      ok: stats.inconsistent === 0,
      detail: stats.inconsistent === 0 ? "Bikes + free docks ≤ total docks at every open station" : `${stats.inconsistent} stations report more bikes + docks than total docks`,
    },
    {
      label: "E-bike counts reported",
      ok: stats.ebikeReported === stats.total,
      detail: `${formatInt(stats.ebikeReported)} of ${formatInt(stats.total)} stations`,
    },
  ];

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(
          [
            ["Stations in feed", stats.total],
            ["In service", stats.open],
            ["Closed or locked", stats.closed],
            ["Bikes docked", stats.bikes],
            ["Of which e-bikes", stats.ebikes],
            ["Free docks", stats.docks],
            ["Stations with no bikes", stats.empty],
            ["Stations with no free docks", stats.full],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="flex flex-col rounded-xl bg-n-0 p-3 ring-1 ring-n-200">
            <dt className="text-caption text-n-600">{label}</dt>
            <dd className="num order-first text-stat text-ink">{formatInt(value)}</dd>
          </div>
        ))}
      </dl>
      <ul className="divide-y divide-n-150 rounded-2xl bg-n-0 ring-1 ring-n-200">
        {checks.map((c) => (
          <li key={c.label} className="flex items-start gap-3 px-4 py-3">
            <span
              className={cn("num mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-micro tracking-wide uppercase", c.ok ? "bg-green-wash text-green-ink" : "bg-low-wash text-low-ink")}
            >
              {c.ok ? "Pass" : "Note"}
            </span>
            <div className="min-w-0">
              <p className="text-ui font-semibold text-ink">{c.label}</p>
              <p className="text-caption text-n-600">{c.detail}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-caption text-n-500">
          From TfL BikePoint via the CyclePulse server’s 60-second shared cache. TfL’s per-station “last changed” time marks when counts last moved, not when they
          were last checked, so it isn’t used as a staleness signal.
        </p>
        <LiveStatus fetchedAt={data.fetchedAt} onRefresh={() => load(true)} />
      </div>
    </div>
  );
}
