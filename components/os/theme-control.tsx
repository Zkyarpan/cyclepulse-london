"use client";

import { ComputerIcon, Moon02Icon, Sun03Icon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";

import { Icon } from "@/components/ui/icon";
import { setThemePreference, useThemePreference, type ThemePreference } from "@/lib/theme/theme";
import { cn } from "@/lib/utils";

const OPTIONS: { value: ThemePreference; label: string; icon: IconSvgElement }[] = [
  { value: "light", label: "Light", icon: Sun03Icon },
  { value: "dark", label: "Dark", icon: Moon02Icon },
  { value: "system", label: "System", icon: ComputerIcon },
];

/** Light / Dark / System as a radio group. `compact` shows icons only (labels stay accessible). */
export function ThemeControl({ compact = false, className }: { compact?: boolean; className?: string }) {
  const pref = useThemePreference();
  return (
    <fieldset className={cn("relative flex rounded-xl bg-n-100 p-0.5", compact && "flex-col", className)}>
      <legend className="sr-only">Appearance</legend>
      {OPTIONS.map((o) => (
        <label key={o.value} className="relative flex-1" title={compact ? o.label : undefined}>
          <input
            type="radio"
            name={compact ? "theme-compact" : "theme"}
            value={o.value}
            checked={pref === o.value}
            onChange={() => setThemePreference(o.value)}
            className="peer sr-only"
          />
          <span
            className={cn(
              "flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] text-caption font-semibold text-n-600 transition-colors peer-checked:bg-n-0 peer-checked:text-ink peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-green hover:text-ink",
              compact ? "size-9" : "h-8 px-2.5",
            )}
          >
            <Icon icon={o.icon} className="size-4" />
            <span className={compact ? "sr-only" : undefined}>{o.label}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
