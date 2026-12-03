"use client";

import { useCommandPalette } from "@/components/command/command-palette";
import { useShortcutLabel } from "@/components/command/search-trigger";

export function HeroSearchHint() {
  const { open } = useCommandPalette();
  const shortcut = useShortcutLabel();
  return (
    <p className="mt-4 hidden text-caption text-n-500 sm:block">
      or{" "}
      <button type="button" onClick={open} className="font-medium text-ink underline decoration-n-300 underline-offset-4 hover:decoration-ink">
        search any docking station
      </button>{" "}
      with <kbd className="num rounded border border-n-200 bg-n-0 px-1 text-[11px]">{shortcut}</kbd>
    </p>
  );
}
