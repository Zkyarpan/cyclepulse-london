"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { useNow } from "@/components/live/live-status";
import type { RunStatus } from "@/lib/agent/types";
import { formatLondonTime } from "@/lib/format";
import { cn } from "@/lib/utils";

import { STATUS_LABEL, StatusPill, StepList, effectiveStatus } from "./activity-log";
import { useAgent } from "./agent-provider";

type Filter = "all" | RunStatus;

/** Every run of this session, newest first, with the tool calls it actually made. */
export function ActivityView() {
  const agent = useAgent();
  const router = useRouter();
  const now = useNow(15_000);
  const [filter, setFilter] = useState<Filter>("all");
  const runs = Object.values(agent.runs).sort((a, b) => b.startedAt - a.startedAt);
  const withStatus = runs.map((r) => ({ run: r, status: effectiveStatus(r, now) }));
  const counts = withStatus.reduce<Partial<Record<RunStatus, number>>>((acc, { status }) => ({ ...acc, [status]: (acc[status] ?? 0) + 1 }), {});
  const shown = filter === "all" ? withStatus : withStatus.filter((r) => r.status === filter);
  const toolCalls = runs.reduce((n, r) => n + r.steps.length, 0);
  const retried = runs.reduce((n, r) => n + r.steps.filter((s) => s.attempts > 1).length, 0);

  if (runs.length === 0) {
    return (
      <div className="max-w-xl rounded-2xl bg-n-0 p-6 ring-1 ring-n-200">
        <h2 className="text-h3 text-ink">No activity in this session</h2>
        <p className="mt-2 text-ui text-n-600">
          Each request to the agent creates a run: the tools it called, in order, how long each took, retries and errors. Runs are kept in memory for this tab only.
        </p>
        <Link href="/" className="mt-5 inline-flex h-11 items-center rounded-xl bg-forest px-4 text-ui font-semibold text-on-accent">
          Ask the agent
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Runs", runs.length],
          ["Tool calls", toolCalls],
          ["Steps retried", retried],
          ["Failed runs", counts.failed ?? 0],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col rounded-xl bg-n-0 p-3 ring-1 ring-n-200">
            <dt className="text-caption text-n-600">{label}</dt>
            <dd className="num order-first text-stat text-ink">{value}</dd>
          </div>
        ))}
      </dl>

      <div role="radiogroup" aria-label="Filter runs by status" className="flex flex-wrap gap-1.5">
        {(["all", ...(Object.keys(STATUS_LABEL) as RunStatus[]).filter((s) => counts[s])] as Filter[]).map((f) => (
          <button
            key={f}
            type="button"
            role="radio"
            aria-checked={filter === f}
            onClick={() => setFilter(f)}
            className={cn("rounded-full px-3 py-1.5 text-caption font-semibold ring-1", filter === f ? "bg-forest text-on-accent ring-forest" : "bg-n-0 text-n-700 ring-n-200 hover:ring-n-300")}
          >
            {f === "all" ? `All ${runs.length}` : `${STATUS_LABEL[f]} ${counts[f]}`}
          </button>
        ))}
      </div>

      <ol className="space-y-3">
        {shown.map(({ run, status }) => (
          <li key={run.id} className="rounded-2xl bg-n-0 p-4 ring-1 ring-n-200">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-ui font-semibold text-ink">“{run.request}”</p>
                <p className="num mt-0.5 text-micro tracking-normal text-n-500">
                  {formatLondonTime(new Date(run.startedAt).toISOString())} · intent {run.intent.kind} · rule {run.intent.rule}
                  {run.endedAt && ` · ${((run.endedAt - run.startedAt) / 1000).toFixed(1)} s`}
                </p>
              </div>
              <StatusPill status={status} />
            </div>
            <StepList steps={run.steps} className="mt-3 border-t border-n-150 pt-3" />
            {run.error && <p className="mt-2 text-caption text-out-ink">{run.error}</p>}
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  agent.focus(run.id);
                  router.push("/");
                }}
                className="rounded-lg px-2.5 py-1.5 text-caption font-semibold text-ink ring-1 ring-n-200 hover:bg-n-100"
              >
                Open in conversation
              </button>
              {(status === "failed" || status === "cancelled" || status === "stale") && (
                <button
                  type="button"
                  onClick={() => {
                    agent.retry(run.id);
                    router.push("/");
                  }}
                  className="rounded-lg px-2.5 py-1.5 text-caption font-semibold text-ink ring-1 ring-n-200 hover:bg-n-100"
                >
                  {status === "stale" ? "Run again with fresh data" : "Retry"}
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
