"use client";

import { Bicycle01Icon, FlashIcon, Search01Icon, SquareParkingIcon } from "@hugeicons/core-free-icons";
import { useState } from "react";

import { Icon } from "@/components/ui/icon";
import { formatDistance } from "@/lib/explore/distance";
import { ebikesActive, markerLevel, relevantCount, type ExploreFilters, type RankedStation } from "@/lib/explore/filters";
import { LEVEL_CLASS } from "@/lib/availability";
import { cn } from "@/lib/utils";

import { MarkerSwatch } from "./marker-swatch";

const PAGE = 50;

interface StationListProps {
  items: RankedStation[];
  filters: ExploreFilters;
  query: string;
  onQueryChange: (q: string) => void;
  onSelect: (id: string) => void;
  /** Sorted by distance from the user (true) or by name. */
  byDistance: boolean;
  totalStations: number;
  className?: string;
}

/**
 * Text alternative to the map and the primary view on small screens: every
 * station that passes the filters, nearest first once the user has shared
 * their location. Renders in pages of 50 to stay light.
 */
export function StationList({ items, filters, query, onQueryChange, onSelect, byDistance, totalStations, className }: StationListProps) {
  const [shown, setShown] = useState(PAGE);
  const visible = items.slice(0, shown);
  const noun = filters.mode === "docks" ? "free docks" : ebikesActive(filters) ? "e-bikes" : "bikes";

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", className)}>
      <div className="px-4 pt-3 pb-2">
        <label className="relative block">
          <span className="sr-only">Filter stations by name or area</span>
          <Icon icon={Search01Icon} className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-n-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              onQueryChange(e.target.value);
              setShown(PAGE);
            }}
            placeholder="Filter by name or area"
            className="h-10 w-full rounded-xl border border-n-200 bg-n-0 pr-3 pl-9 text-ui text-ink placeholder:text-n-500 focus-visible:border-green focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-green/20"
          />
        </label>
        <p className="mt-2 text-caption text-n-500" aria-live="polite">
          <span className="num">{items.length.toLocaleString("en-GB")}</span> of{" "}
          <span className="num">{totalStations.toLocaleString("en-GB")}</span> stations
          {byDistance ? " · nearest first (straight line)" : " · A–Z"}
        </p>
      </div>

      {items.length === 0 ? (
        <div className="px-4 py-10 text-center text-ui text-n-600">
          <p className="font-semibold text-ink">No stations match</p>
          <p className="mt-1">Try a lower minimum, turn off a filter, or clear the search.</p>
        </div>
      ) : (
        <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4" aria-label="Stations">
          {visible.map(({ station: s, distance }) => {
            const level = markerLevel(s, filters);
            const count = relevantCount(s, filters) ?? s.bikes;
            const showEbikes = filters.mode === "bikes" && !ebikesActive(filters) && s.eBikes !== null && s.eBikes > 0;
            const tone = level === "ok" || level === "low" || level === "none" ? LEVEL_CLASS[level].ink : "text-n-500";
            return (
              <li key={s.id}>
                <button
                  type="button"
                  id={`station-item-${s.id}`}
                  onClick={() => onSelect(s.id)}
                  className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-n-50 focus-visible:bg-n-50"
                >
                  <MarkerSwatch level={level} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-ui font-semibold text-ink">{s.name}</span>
                    <span className="block truncate text-caption text-n-500">
                      {s.area || "London"}
                      {distance !== null && <> · {formatDistance(distance)}</>}
                    </span>
                  </span>
                  {s.operational ? (
                    <span className="flex shrink-0 flex-col items-end">
                      <span className={cn("num text-ui font-semibold", tone)}>
                        {count}
                        <span className="sr-only"> {noun}</span>
                        <Icon
                          icon={filters.mode === "docks" ? SquareParkingIcon : ebikesActive(filters) ? FlashIcon : Bicycle01Icon}
                          className="ml-1 inline size-3.5 align-[-2px]"
                        />
                      </span>
                      {showEbikes && (
                        <span className="num text-micro tracking-normal text-n-500">
                          {s.eBikes}
                          <span className="sr-only"> e-bikes</span>
                          <Icon icon={FlashIcon} className="ml-0.5 inline size-3 align-[-2px]" />
                        </span>
                      )}
                    </span>
                  ) : (
                    <span className="shrink-0 text-caption text-n-500">Not in service</span>
                  )}
                </button>
              </li>
            );
          })}
          {items.length > shown && (
            <li className="px-2 pt-2">
              <button
                type="button"
                onClick={() => setShown((n) => n + PAGE)}
                className="h-10 w-full rounded-xl border border-n-200 text-ui font-semibold text-ink hover:bg-n-50"
              >
                Show {Math.min(PAGE, items.length - shown)} more
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
