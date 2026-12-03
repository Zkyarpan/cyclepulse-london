"use client";

import { LEVEL_COPY } from "@/lib/availability";
import { ebikesActive, type ExploreFilters } from "@/lib/explore/filters";
import { cn } from "@/lib/utils";

import { MarkerSwatch } from "./marker-swatch";

/** Map key. Collapsed to a "Key" button on small screens. */
export function MapLegend({ filters, defaultOpen, className }: { filters: ExploreFilters; defaultOpen: boolean; className?: string }) {
  const ebikes = ebikesActive(filters);
  const copy = LEVEL_COPY[filters.mode];
  const label = (s: string) => (ebikes ? s.replace("bikes", "e-bikes") : s);

  return (
    <details
      // Re-key so the default applies when the breakpoint changes.
      key={String(defaultOpen)}
      open={defaultOpen}
      className={cn("group rounded-xl bg-n-0/95 text-caption shadow-float backdrop-blur-sm", className)}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 font-semibold text-ink [&::-webkit-details-marker]:hidden">
        <span className="flex -space-x-1" aria-hidden>
          <MarkerSwatch level="ok" className="size-2.5" />
          <MarkerSwatch level="low" className="size-2.5" />
          <MarkerSwatch level="none" className="size-2.5" />
        </span>
        Key
        <span className="ml-auto text-n-500 group-open:hidden">Show</span>
        <span className="ml-auto hidden text-n-500 group-open:inline">Hide</span>
      </summary>
      <ul className="space-y-1.5 px-3 pb-3 text-n-700">
        <li className="flex items-center gap-2">
          <MarkerSwatch level="ok" />
          {label(copy.ok)}
        </li>
        <li className="flex items-center gap-2">
          <MarkerSwatch level="low" />
          {label(copy.low)}
        </li>
        <li className="flex items-center gap-2">
          <MarkerSwatch level="none" />
          {label(copy.none)} <span className="text-n-500">(hollow)</span>
        </li>
        <li className="flex items-center gap-2">
          <MarkerSwatch level="closed" />
          Not in service
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="grid size-4 place-items-center rounded-full bg-forest text-[8px] font-bold text-on-accent">
            9
          </span>
          Group of stations, select to zoom
        </li>
        <li className="pt-1 text-n-500">Numbers appear on markers when you zoom in.</li>
      </ul>
    </details>
  );
}
