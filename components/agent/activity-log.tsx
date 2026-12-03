"use client";

import { AlertCircleIcon, Cancel01Icon, CheckmarkCircle02Icon, Loading03Icon } from "@hugeicons/core-free-icons";

import { useNow } from "@/components/live/live-status";
import { Icon } from "@/components/ui/icon";
import type { Run, RunStatus, StepRecord } from "@/lib/agent/types";
import { FRESHNESS_THRESHOLDS } from "@/lib/format";
import { cn } from "@/lib/utils";

export const STATUS_LABEL: Record<RunStatus, string> = {
  idle: "Idle",
  planning: "Planning",
  fetching: "Fetching",
  analysing: "Analysing",
  completed: "Completed",
  failed: "Failed",
  cancelled: "Cancelled",
  stale: "Stale",
};

/** A completed run whose TfL data has aged past the "delayed" threshold is shown as stale. */
export function effectiveStatus(run: Run, now: number | null): RunStatus {
  if (run.status === "completed" && run.fetchedAt && now !== null && now - Date.parse(run.fetchedAt) > FRESHNESS_THRESHOLDS.delayedAfterMs) {
    return "stale";
  }
  return run.status;
}

export function StatusPill({ status, className }: { status: RunStatus; className?: string }) {
  const tone =
    status === "completed"
      ? "bg-green-wash text-green-ink"
      : status === "failed"
        ? "bg-out-wash text-out-ink"
        : status === "stale"
          ? "bg-low-wash text-low-ink"
          : status === "cancelled" || status === "idle"
            ? "bg-n-100 text-n-600"
            : "bg-n-100 text-ink";
  const busy = status === "planning" || status === "fetching" || status === "analysing";
  return (
    <span className={cn("num inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-micro tracking-wide uppercase", tone, className)}>
      {busy && <span className="size-1.5 rounded-full bg-current motion-safe:animate-pulse" aria-hidden />}
      {STATUS_LABEL[status]}
    </span>
  );
}

function duration(step: StepRecord) {
  if (!step.endedAt) return null;
  const ms = step.endedAt - step.startedAt;
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}

const STEP_ICON = { running: Loading03Icon, done: CheckmarkCircle02Icon, failed: AlertCircleIcon, cancelled: Cancel01Icon } as const;
const STEP_TONE = { running: "text-n-600 motion-safe:animate-spin", done: "text-green-ink", failed: "text-out-ink", cancelled: "text-n-500" } as const;

/** The real tool calls of one run, in order, with their actual outcomes. */
export function StepList({ steps, className }: { steps: StepRecord[]; className?: string }) {
  if (steps.length === 0) {
    return <p className={cn("text-caption text-n-500", className)}>No tools were needed: answered from the request alone.</p>;
  }
  return (
    <ol className={cn("space-y-2.5", className)}>
      {steps.map((s) => (
        <li key={s.id} className="flex gap-2.5">
          <Icon icon={STEP_ICON[s.status]} className={cn("mt-0.5 size-4", STEP_TONE[s.status])} label={s.status} />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-baseline gap-x-2 text-caption">
              <span className="font-semibold text-ink">{s.title}</span>
              <code className="num text-micro tracking-normal text-n-500">{s.tool}</code>
            </p>
            {s.summary && <p className="text-caption text-n-600">{s.summary}</p>}
            {s.error && <p className="text-caption text-out-ink">{s.error}</p>}
          </div>
          <span className="num shrink-0 text-micro tracking-normal text-n-500">
            {duration(s)}
            {s.attempts > 1 && ` · ${s.attempts} tries`}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function RunHeader({ run }: { run: Run }) {
  const now = useNow(15_000);
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="min-w-0 truncate text-caption font-semibold text-ink">“{run.request}”</p>
      <StatusPill status={effectiveStatus(run, now)} />
    </div>
  );
}
