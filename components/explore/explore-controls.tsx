"use client";

import { Bicycle01Icon, FlashIcon, Location01Icon, SquareParkingIcon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import type { ReactNode } from "react";

import { Icon } from "@/components/ui/icon";
import { MIN_COUNT_OPTIONS, type ExploreFilters, type ExploreMode, type MinCount } from "@/lib/explore/filters";
import { cn } from "@/lib/utils";

interface ExploreControlsProps {
  filters: ExploreFilters;
  onChange: (next: ExploreFilters) => void;
  onLocate: () => void;
  locating: boolean;
  located: boolean;
  className?: string;
}

const MODES: { value: ExploreMode; label: string; icon: IconSvgElement }[] = [
  { value: "bikes", label: "Bikes", icon: Bicycle01Icon },
  { value: "docks", label: "Docks", icon: SquareParkingIcon },
];

const minLabel = (min: MinCount) => (min === 0 ? "Any" : `${min}+`);

/**
 * Mode, filters and "near me", as native radios and checkboxes so keyboard and
 * screen-reader behaviour comes for free. One row: wraps on desktop, scrolls
 * sideways on narrow screens.
 */
export function ExploreControls({ filters, onChange, onLocate, locating, located, className }: ExploreControlsProps) {
  const set = (patch: Partial<ExploreFilters>) => onChange({ ...filters, ...patch });
  const noun = filters.mode === "docks" ? "free docks" : filters.ebikesOnly ? "e-bikes" : "bikes";

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <fieldset className="relative flex shrink-0 rounded-xl bg-n-100 p-0.5">
        <legend className="sr-only">Looking for</legend>
        {MODES.map((m) => (
          <label key={m.value} className="relative">
            <input
              type="radio"
              name="explore-mode"
              value={m.value}
              checked={filters.mode === m.value}
              onChange={() => set({ mode: m.value })}
              className="peer sr-only"
            />
            <span className="flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] px-3 text-ui font-semibold text-n-600 transition-colors peer-checked:bg-n-0 peer-checked:text-forest peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-green hover:text-ink">
              <Icon icon={m.icon} className="size-4" />
              {m.label}
            </span>
          </label>
        ))}
      </fieldset>

      <Chip
        type="button"
        pressed={located}
        onClick={onLocate}
        disabled={locating}
        icon={<Icon icon={Location01Icon} className={cn("size-4", locating && "motion-safe:animate-pulse")} />}
      >
        {locating ? "Locating…" : "Near me"}
      </Chip>

      {filters.mode === "bikes" && (
        <label className="relative shrink-0">
          <input
            type="checkbox"
            checked={filters.ebikesOnly}
            onChange={(e) => set({ ebikesOnly: e.target.checked })}
            className="peer sr-only"
          />
          <span className={chipClass(filters.ebikesOnly)}>
            <Icon icon={FlashIcon} className="size-4" />
            E-bikes only
          </span>
        </label>
      )}

      <fieldset className="relative flex shrink-0 items-center gap-1 rounded-xl border border-n-200 bg-n-0 p-0.5 pl-2.5">
        <legend className="sr-only">Minimum {noun} available</legend>
        <span className="mr-0.5 text-caption font-medium text-n-500" aria-hidden>
          At least
        </span>
        {MIN_COUNT_OPTIONS.map((min) => (
          <label key={min} className="relative">
            <input
              type="radio"
              name="explore-min"
              value={min}
              checked={filters.min === min}
              onChange={() => set({ min })}
              className="peer sr-only"
            />
            <span className="num flex h-8 min-w-9 cursor-pointer items-center justify-center rounded-[9px] px-2 text-caption font-semibold text-n-600 transition-colors peer-checked:bg-forest peer-checked:text-on-accent peer-focus-visible:outline-2 peer-focus-visible:outline-green hover:bg-n-100 peer-checked:hover:bg-forest">
              <span className="sr-only">{min === 0 ? "Any number" : `${min} or more`}</span>
              <span aria-hidden>{minLabel(min)}</span>
            </span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}

function chipClass(active: boolean) {
  return cn(
    "flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-ui font-semibold whitespace-nowrap transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-green",
    active ? "border-forest bg-forest text-on-accent" : "border-n-200 bg-n-0 text-n-700 hover:border-n-300 hover:text-ink",
  );
}

function Chip({
  pressed,
  icon,
  children,
  className,
  ...rest
}: React.ComponentProps<"button"> & { pressed: boolean; icon: ReactNode }) {
  return (
    <button {...rest} aria-pressed={pressed} className={cn(chipClass(pressed), "disabled:opacity-70", className)}>
      {icon}
      {children}
    </button>
  );
}
