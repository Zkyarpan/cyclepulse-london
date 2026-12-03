"use client";

import { Refresh01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/ui/icon";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, useTransition } from "react";

import { cn } from "@/lib/utils";
import { formatAge, formatLondonTime, freshnessOf, type Freshness } from "@/lib/format";

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useIsOnline() {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

/** Current time, ticking every `intervalMs`. Null until mounted (keeps prerender deterministic). */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = window.setInterval(tick, intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

const TONE: Record<Freshness | "offline", { dot: string; text: string; label: string }> = {
  live: { dot: "bg-green", text: "text-green-ink", label: "Live" },
  delayed: { dot: "bg-low", text: "text-low-ink", label: "Delayed" },
  stale: { dot: "bg-out", text: "text-out-ink", label: "Out of date" },
  offline: { dot: "bg-offline", text: "text-n-600", label: "Offline" },
};

interface LiveStatusProps {
  /** When this server fetched the data from TfL (ISO). */
  fetchedAt: string;
  className?: string;
  /** Show a refresh action when the data is no longer live. */
  refreshable?: boolean;
  /** Custom refresh for client-fetched data. Defaults to re-rendering the route. */
  onRefresh?: () => void;
}

/**
 * Honest freshness indicator. Shows the absolute fetch time immediately and a
 * relative age once mounted. Escalates to Delayed (5 min) and Out of date
 * (15 min), and never calls cached data "live" while the device is offline.
 */
export function LiveStatus({ fetchedAt, className, refreshable = true, onRefresh }: LiveStatusProps) {
  const now = useNow();
  const online = useIsOnline();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const age = now === null ? 0 : now - Date.parse(fetchedAt);
  const state: Freshness | "offline" = !online ? "offline" : freshnessOf(age);
  const tone = TONE[state];
  const time = formatLondonTime(fetchedAt);

  return (
    <div className={cn("inline-flex items-center gap-2 text-caption", className)}>
      <span className="relative flex size-2" aria-hidden>
        {state === "live" && <span className={cn("absolute inset-0 rounded-full motion-safe:animate-live-ping", tone.dot)} />}
        <span className={cn("relative size-2 rounded-full", tone.dot)} />
      </span>
      <span className={cn("font-semibold", tone.text)}>{tone.label}</span>
      <span className="text-n-500">
        <span className="sr-only">TfL data fetched at </span>
        <time dateTime={fetchedAt} className="num">
          {time}
        </time>
        {now !== null && <span> · {formatAge(age)}</span>}
        {state === "offline" && <span> · showing last data received</span>}
      </span>
      {refreshable && state !== "live" && state !== "offline" && (
        <button
          type="button"
          onClick={() => (onRefresh ? onRefresh() : startTransition(() => router.refresh()))}
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium text-ink hover:bg-n-100 disabled:opacity-60"
          disabled={pending}
        >
          <Icon icon={Refresh01Icon} className={cn("size-3.5", pending && "motion-safe:animate-spin")} />
          Refresh
        </button>
      )}
    </div>
  );
}
