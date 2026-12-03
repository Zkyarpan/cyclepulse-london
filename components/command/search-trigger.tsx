"use client";

import { Search01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/ui/icon";
import { useSyncExternalStore } from "react";

import { useCommandPalette } from "@/components/command/command-palette";
import { cn } from "@/lib/utils";

const noop = () => () => {};

/** "⌘K" on Apple platforms, "Ctrl K" elsewhere. Server snapshot avoids hydration mismatch. */
export function useShortcutLabel() {
  return useSyncExternalStore(
    noop,
    () => (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? "⌘K" : "Ctrl K"),
    () => "⌘K",
  );
}

export function SearchTrigger({ variant = "field", className }: { variant?: "field" | "icon"; className?: string }) {
  const { open } = useCommandPalette();
  const shortcut = useShortcutLabel();

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={open}
        aria-label="Search stations"
        className={cn(
          "inline-flex size-10 items-center justify-center rounded-lg text-ink transition-colors hover:bg-n-100 active:scale-95",
          className,
        )}
      >
        <Icon icon={Search01Icon} className="size-[18px]" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={open}
      aria-keyshortcuts="Meta+K Control+K"
      className={cn(
        "group inline-flex h-9 items-center gap-2 rounded-lg border border-n-200 bg-n-0 pr-1.5 pl-3 text-ui text-n-500 shadow-xs transition-[border-color,box-shadow] hover:border-n-300 hover:shadow-sm active:scale-[0.99]",
        className,
      )}
    >
      <Icon icon={Search01Icon} className="size-4 text-n-400" />
      <span className="flex-1 text-left">Search stations</span>
      <kbd className="num ml-3 rounded-md border border-n-200 bg-n-50 px-1.5 py-0.5 text-[11px] text-n-600">{shortcut}</kbd>
    </button>
  );
}
