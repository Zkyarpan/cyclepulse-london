import { Analytics01Icon, Bicycle01Icon, Clock01Icon, MapsIcon, Search01Icon, SquareParkingIcon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import type { ReactNode } from "react";

import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

function Tile({
  icon,
  title,
  body,
  children,
  className,
}: {
  icon: IconSvgElement;
  title: string;
  body: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl bg-n-0 p-6 shadow-sm transition-shadow duration-300 hover:shadow-md",
        className,
      )}
    >
      <span className="grid size-9 place-items-center rounded-lg bg-n-50 text-forest ring-1 ring-n-150">
        <Icon icon={icon} className="size-[18px]" />
      </span>
      <h3 className="mt-5 text-h3 text-ink">{title}</h3>
      <p className="mt-1.5 max-w-sm text-body text-n-600">{body}</p>
      {children && <div className="mt-6 flex flex-1 items-end">{children}</div>}
    </article>
  );
}

/** Marker shapes as they appear on the map (illustration; no data). */
function MarkerPin({ tone, className }: { tone: "ok" | "low" | "out"; className?: string }) {
  const bg = { ok: "bg-ok", low: "bg-low", out: "bg-out" }[tone];
  return (
    <span className={cn("absolute flex -translate-x-1/2 -translate-y-full flex-col items-center", className)}>
      <span className={cn("grid h-6 min-w-8 place-items-center rounded-full px-1.5 text-white shadow-md ring-2 ring-white", bg)}>
        <Icon icon={Bicycle01Icon} className={cn("size-3.5", tone === "low" && "text-ink")} strokeWidth={2} />
      </span>
      <span className={cn("-mt-0.5 size-1.5 rotate-45", bg)} />
    </span>
  );
}

export function FeatureBento() {
  return (
    <section aria-labelledby="features-title" className="pt-[calc(var(--cp-section)*0.6)] pb-[var(--cp-section)]">
      <div className="container-page">
        <div className="max-w-2xl">
          <p className="eyebrow text-green-ink">The product</p>
          <h2 id="features-title" className="mt-3 text-h1 text-ink">
            Built for the moment you need a bike.
          </h2>
          <p className="mt-4 text-lead text-n-600">
            Open it at the kerb, see what’s there, go. Everything else (history, patterns, methodology) is one tap away, never
            in the way.
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-6 lg:grid-rows-[auto_auto_auto]">
          <Tile
            icon={MapsIcon}
            title="Every dock on one live map"
            body="Markers carry the count you care about, coloured by how many are left, so you can read the street at a glance."
            className="sm:col-span-2 lg:col-span-4 lg:row-span-2"
          >
            <div
              className="relative h-56 w-full overflow-hidden rounded-xl bg-n-50 ring-1 ring-n-150 sm:h-64 lg:h-full lg:min-h-72"
              aria-hidden
            >
              <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 600 300">
                <g stroke="var(--cp-n-200)" strokeWidth="10" fill="none" strokeLinecap="round">
                  <path d="M-20 70 H640" />
                  <path d="M-20 210 C120 200 220 240 360 220 S520 160 640 170" />
                  <path d="M150 -20 V320" />
                  <path d="M420 -20 C400 80 440 180 410 320" />
                </g>
                <g stroke="var(--cp-n-100)" strokeWidth="4" fill="none">
                  <path d="M-20 140 H640" />
                  <path d="M280 -20 V320" />
                  <path d="M520 -20 V320" />
                </g>
                <path d="M-20 270 C100 250 200 300 330 280 S520 250 640 262" stroke="#DCE8F0" strokeWidth="26" fill="none" />
              </svg>
              <MarkerPin tone="ok" className="top-[42%] left-[26%]" />
              <MarkerPin tone="low" className="top-[30%] left-[58%]" />
              <MarkerPin tone="ok" className="top-[66%] left-[46%]" />
              <MarkerPin tone="out" className="top-[58%] left-[78%]" />
              <span className="absolute top-[42%] left-[26%] -translate-x-1/2 translate-y-2 rounded-full bg-forest/10 p-5" />
              <span className="eyebrow absolute right-3 bottom-3 rounded bg-n-0/90 px-1.5 py-0.5 text-[10px] text-n-500">Illustration</span>
            </div>
          </Tile>

          <Tile
            icon={Bicycle01Icon}
            title="Find a bike, or a dock"
            body="One switch flips every marker between bikes to take and free docks to return to."
            className="lg:col-span-2"
          >
            <div className="inline-flex rounded-lg bg-n-100 p-0.5 text-ui font-medium" aria-hidden>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-n-0 px-2.5 py-1.5 text-ink shadow-sm">
                <Icon icon={Bicycle01Icon} />
                Find a bike
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-n-600">
                <Icon icon={SquareParkingIcon} />
                Return a bike
              </span>
            </div>
          </Tile>

          <Tile
            icon={Clock01Icon}
            title="Honest about freshness"
            body="Every number shows when TfL reported it. Delayed or offline data is labelled, never passed off as live."
            className="lg:col-span-2"
          >
            <ul className="flex flex-col gap-1.5 text-caption" aria-hidden>
              {[
                ["bg-green", "text-green-ink", "Live"],
                ["bg-low", "text-low-ink", "Delayed"],
                ["bg-out", "text-out-ink", "Out of date"],
              ].map(([dot, ink, label]) => (
                <li key={label} className="flex items-center gap-2">
                  <span className={cn("size-2 rounded-full", dot)} />
                  <span className={cn("font-semibold", ink)}>{label}</span>
                </li>
              ))}
            </ul>
          </Tile>

          <Tile
            icon={SquareParkingIcon}
            title="Capacity at a glance"
            body="Bikes, free docks and out-of-service docks in one bar, with the real numbers beside it."
            className="lg:col-span-2"
          >
            <div className="w-full" aria-hidden>
              <div className="flex h-2 overflow-hidden rounded-full bg-n-100">
                <span className="w-[46%] bg-forest" />
                <span className="w-[38%] bg-lime" />
                <span className="w-[16%] bg-n-300" />
              </div>
              <div className="mt-2 flex gap-3 text-[11px] text-n-600">
                <span className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-forest" />Bikes</span>
                <span className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-lime ring-1 ring-forest/20" />Free docks</span>
                <span className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-n-300" />Unavailable</span>
              </div>
            </div>
          </Tile>

          <Tile
            icon={Search01Icon}
            title="Search in a keystroke"
            body="Jump to any station by street or area from anywhere in the app."
            className="lg:col-span-2"
          >
            <div className="flex items-center gap-1.5" aria-hidden>
              <kbd className="num grid h-10 min-w-10 place-items-center rounded-lg border border-n-200 bg-n-0 px-2 text-ui shadow-[0_2px_0_var(--cp-n-200)]">⌘</kbd>
              <kbd className="num grid h-10 min-w-10 place-items-center rounded-lg border border-n-200 bg-n-0 px-2 text-ui shadow-[0_2px_0_var(--cp-n-200)]">K</kbd>
              <span className="ml-2 text-caption text-n-500">or tap search on mobile</span>
            </div>
          </Tile>

          <Tile
            icon={Analytics01Icon}
            title="Context from history"
            body="See how a station typically behaved in the historical sample, clearly separated from what’s live now."
            className="lg:col-span-2"
          >
            <span className="eyebrow rounded-md bg-historical-wash px-2 py-1 text-historical">Historical · May 2022 sample</span>
          </Tile>
        </div>
      </div>
    </section>
  );
}
