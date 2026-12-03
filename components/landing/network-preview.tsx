"use client";

import { ArrowUpRight01Icon, Bicycle01Icon, FlashIcon, Search01Icon, SquareParkingIcon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import { memo, useCallback, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

import { useCommandPalette } from "@/components/command/command-palette";
import { LiveStatus } from "@/components/live/live-status";
import { Icon } from "@/components/ui/icon";
import { NumberTicker } from "@/components/ui/number-ticker";
import { Skeleton } from "@/components/ui/skeleton";
import { availabilityLevel, LEVEL_CLASS, LEVEL_COPY, type AvailabilityLevel, type AvailabilityMode } from "@/lib/availability";
import { NETWORK_VB_H, NETWORK_VB_W } from "@/lib/geo/network-frame";
import { LONDON_NETWORK_BOUNDS, project, smoothPath } from "@/lib/geo/projection";
import { THAMES_WAYPOINTS } from "@/lib/geo/thames";
import type { CompactStation } from "@/lib/tfl/compact";
import { unpackStations, type PackedPoint } from "@/lib/tfl/packed";
import { loadStations } from "@/lib/tfl/station-store";
import { cn } from "@/lib/utils";

const HIT_RADIUS = 26;

const RIVER_PATH = smoothPath(
  THAMES_WAYPOINTS.map(([la, lo]) => project(la, lo, LONDON_NETWORK_BOUNDS, NETWORK_VB_W, NETWORK_VB_H)),
);

const LEVEL_CODE: Record<AvailabilityLevel, string> = { ok: "o", low: "l", none: "n" };

const Dots = memo(function Dots({ points }: { points: PackedPoint[] }) {
  return (
    <g className="motion-safe:animate-in motion-safe:fade-in motion-safe:duration-700">
      {points.map((p) => (
        <circle
          key={p.id}
          cx={p.x}
          cy={p.y}
          r={4.6}
          data-b={p.operational ? LEVEL_CODE[availabilityLevel(p.bikes)] : "c"}
          data-d={p.operational ? LEVEL_CODE[availabilityLevel(p.emptyDocks)] : "c"}
        />
      ))}
    </g>
  );
});

interface Props {
  packed: string;
  fetchedAt: string;
  /** Pre-selected station (full details) so the card renders without a request. */
  initial: CompactStation | null;
}

export function NetworkPreview({ packed, fetchedAt, initial }: Props) {
  const { open } = useCommandPalette();
  const [mode, setMode] = useState<AvailabilityMode>("bikes");
  const svgRef = useRef<SVGSVGElement>(null);

  const points = useMemo(() => unpackStations(packed), [packed]);
  const byX = useMemo(() => [...points].sort((a, b) => a.x - b.x), [points]);
  const pointById = useMemo(() => new Map(points.map((p) => [p.id, p])), [points]);
  const operational = useMemo(() => points.filter((p) => p.operational).length, [points]);

  const [selectedId, setSelectedId] = useState<string | undefined>(initial?.id);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [labels, setLabels] = useState<Map<string, { name: string; area: string }> | null>(null);
  const requested = useRef(false);

  // Names load on first interaction (counts come from the packed payload).
  const ensureLabels = useCallback(() => {
    if (requested.current) return;
    requested.current = true;
    loadStations()
      .then((n) => setLabels(new Map(n.stations.map((s) => [s.id, { name: s.name, area: s.area }]))))
      .catch(() => {
        requested.current = false;
      });
  }, []);

  const activeId = hoverId ?? selectedId;
  const activePoint = activeId ? pointById.get(activeId) : undefined;
  const activeLabel =
    activeId === initial?.id && initial ? { name: initial.name, area: initial.area } : activeId ? labels?.get(activeId) : undefined;

  const nearestAt = (clientX: number, clientY: number): PackedPoint | null => {
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) return null;
    const pt = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    let best: PackedPoint | null = null;
    let bestD = HIT_RADIUS ** 2;
    for (const p of points) {
      const d = (p.x - pt.x) ** 2 + (p.y - pt.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  };

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (e.pointerType !== "mouse") return;
    setHoverId(nearestAt(e.clientX, e.clientY)?.id ?? null);
  };
  const onPointerUp = (e: PointerEvent<SVGSVGElement>) => {
    ensureLabels();
    const hit = nearestAt(e.clientX, e.clientY);
    if (hit) setSelectedId(hit.id);
  };
  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    ensureLabels();
    setHoverId(null);
    const i = byX.findIndex((p) => p.id === selectedId);
    const step = e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 1;
    setSelectedId(byX[(i + step + byX.length) % byX.length].id);
  };

  return (
    <div className="relative overflow-hidden rounded-2xl bg-n-0 shadow-lg">
      {/* App chrome */}
      <div className="flex flex-wrap items-center gap-2 border-b border-n-150 px-3 py-2.5 sm:px-4">
        <button
          type="button"
          onClick={open}
          className="inline-flex h-9 min-w-0 basis-full items-center gap-2 rounded-lg bg-n-50 px-3 text-ui text-n-500 ring-1 ring-n-200 transition-shadow ring-inset hover:ring-n-300 sm:flex-1 sm:basis-auto"
        >
          <Icon icon={Search01Icon} className="text-n-400" />
          <span className="truncate">Search {operational} stations</span>
        </button>
        <div role="radiogroup" aria-label="Colour stations by" className="flex h-9 flex-1 rounded-lg bg-n-100 p-0.5 sm:flex-none">
          {(["bikes", "docks"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => setMode(m)}
              className={cn(
                "inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 text-ui font-medium whitespace-nowrap transition-all duration-200 sm:flex-none",
                mode === m ? "bg-n-0 text-ink shadow-sm" : "text-n-600 hover:text-ink",
              )}
            >
              <Icon icon={m === "bikes" ? Bicycle01Icon : SquareParkingIcon} />
              {m === "bikes" ? "Find a bike" : "Return a bike"}
            </button>
          ))}
        </div>
      </div>

      {/* Map */}
      <div className="relative bg-[linear-gradient(180deg,var(--cp-n-25),var(--cp-n-50))]">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${NETWORK_VB_W} ${NETWORK_VB_H}`}
          data-mode={mode}
          className="cp-net block h-auto w-full touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-green focus-visible:ring-inset"
          role="group"
          aria-roledescription="network map"
          aria-label={`Live map of ${points.length} docking stations, coloured by ${mode === "bikes" ? "bikes" : "free docks"} available. Use the arrow keys to move between stations.`}
          tabIndex={0}
          onPointerEnter={ensureLabels}
          onFocus={ensureLabels}
          onPointerMove={onPointerMove}
          onPointerLeave={() => setHoverId(null)}
          onPointerUp={onPointerUp}
          onKeyDown={onKeyDown}
        >
          <defs>
            <pattern id="cp-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M40 0H0V40" fill="none" stroke="var(--cp-n-150)" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width={NETWORK_VB_W} height={NETWORK_VB_H} fill="url(#cp-grid)" opacity="0.7" />
          <path d={RIVER_PATH} fill="none" stroke="#DCE8F0" strokeWidth="22" strokeLinecap="round" strokeLinejoin="round" />
          <path d={RIVER_PATH} fill="none" stroke="#C9DCE8" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
          <Dots points={points} />
          {activePoint && (
            <g pointerEvents="none" key={activePoint.id}>
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r={18}
                className="fill-forest/10 motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:duration-200"
              />
              <circle cx={activePoint.x} cy={activePoint.y} r={8.5} className="fill-n-0 stroke-forest" strokeWidth={3.5} />
            </g>
          )}
        </svg>

        <LiveStatus
          fetchedAt={fetchedAt}
          refreshable={false}
          className="absolute top-3 left-3 rounded-lg bg-n-0/90 px-2.5 py-1 shadow-sm backdrop-blur"
        />
        <Legend mode={mode} className="absolute right-3 bottom-3 hidden sm:flex" />
      </div>

      {/* Station card */}
      <div className="border-t border-n-150 p-3 sm:p-4" aria-live="polite">
        {activePoint ? (
          <StationSummary point={activePoint} label={activeLabel} />
        ) : (
          <p className="text-caption text-n-500">Select a station on the map.</p>
        )}
      </div>
      <Legend mode={mode} className="flex border-t border-n-150 px-3 py-2 sm:hidden" />
    </div>
  );
}

function Legend({ mode, className }: { mode: AvailabilityMode; className?: string }) {
  return (
    <ul
      className={cn(
        "flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-n-0/90 px-2.5 py-1.5 text-[11px] text-n-600 sm:shadow-sm sm:backdrop-blur",
        className,
      )}
      aria-label="Legend"
    >
      {(["ok", "low", "none"] as const).map((lvl) => (
        <li key={lvl} className="flex items-center gap-1.5">
          <span className={cn("size-2 rounded-full", LEVEL_CLASS[lvl].dot)} aria-hidden />
          {LEVEL_COPY[mode][lvl]}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span className="size-2 rounded-full bg-n-300" aria-hidden />
        Closed
      </li>
    </ul>
  );
}

function StationSummary({ point: p, label }: { point: PackedPoint; label?: { name: string; area: string } }) {
  const unavailable = Math.max(0, p.totalDocks - p.bikes - p.emptyDocks);
  const total = Math.max(1, p.totalDocks);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          {label ? (
            <>
              <p className="truncate text-ui font-semibold text-ink">{label.name}</p>
              <p className="truncate text-caption text-n-500">{label.area || "London"}</p>
            </>
          ) : (
            <div className="flex flex-col gap-1.5 py-0.5" aria-label="Loading station name">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3.5 w-24" />
            </div>
          )}
        </div>
        <Link
          href={`/explore?station=${encodeURIComponent(p.id)}`}
          className="inline-flex shrink-0 items-center gap-1 text-ui font-semibold text-forest hover:underline"
        >
          Details
          <Icon icon={ArrowUpRight01Icon} />
        </Link>
      </div>

      {p.operational ? (
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <Metric icon={Bicycle01Icon} label="Bikes" value={p.bikes} tone={LEVEL_CLASS[availabilityLevel(p.bikes)].ink} />
          {p.eBikes !== null && <Metric icon={FlashIcon} label="E-bikes" value={p.eBikes} />}
          <Metric
            icon={SquareParkingIcon}
            label="Free docks"
            value={p.emptyDocks}
            tone={LEVEL_CLASS[availabilityLevel(p.emptyDocks)].ink}
          />
          <div className="min-w-40 flex-1 pb-1" aria-hidden>
            <div className="flex h-1.5 gap-px overflow-hidden rounded-full bg-n-100">
              <span className="bg-forest transition-[width] duration-500" style={{ width: `${(p.bikes / total) * 100}%` }} />
              <span className="bg-lime transition-[width] duration-500" style={{ width: `${(p.emptyDocks / total) * 100}%` }} />
              <span className="bg-n-300" style={{ width: `${(unavailable / total) * 100}%` }} />
            </div>
            <p className="num mt-1.5 text-[11px] whitespace-nowrap text-n-500">
              {p.totalDocks} docks{unavailable > 0 ? ` · ${unavailable} unavailable` : ""}
            </p>
          </div>
        </div>
      ) : (
        <p className="text-caption text-n-600">TfL reports this station as closed.</p>
      )}
    </div>
  );
}

function Metric({ icon, label, value, tone }: { icon: Parameters<typeof Icon>[0]["icon"]; label: string; value: number; tone?: string }): ReactNode {
  return (
    <div className="flex flex-col">
      <span className="flex items-center gap-1 text-[11px] font-medium whitespace-nowrap text-n-500">
        <Icon icon={icon} className="size-3.5" />
        {label}
      </span>
      <NumberTicker value={value} className={cn("text-h3 font-medium tracking-tight", tone ?? "text-ink")} />
    </div>
  );
}
