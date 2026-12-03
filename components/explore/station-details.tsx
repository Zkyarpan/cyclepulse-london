"use client";

import { Alert02Icon, ArrowLeft01Icon, Bicycle01Icon, Cancel01Icon, FlashIcon, Link01Icon, Location01Icon, SquareParkingIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { useState, type Ref } from "react";

import { LiveStatus } from "@/components/live/live-status";
import { Icon } from "@/components/ui/icon";
import { availabilityLevel, LEVEL_CLASS } from "@/lib/availability";
import { formatDistance } from "@/lib/explore/distance";
import { formatLondonDateTime, formatLondonTime } from "@/lib/format";
import type { CompactStation } from "@/lib/tfl/compact";
import { cn } from "@/lib/utils";

interface StationDetailsProps {
  station: CompactStation;
  fetchedAt: string;
  /** Straight-line metres from the user, when known. */
  distance: number | null;
  onClose: () => void;
  onRefresh: () => void;
  /** "panel" shows a back arrow (desktop sidebar); "drawer" a close cross. */
  variant: "panel" | "drawer";
  headingRef?: Ref<HTMLHeadingElement>;
}

/** Live detail for one station: counts, what they mean, and how fresh they are. */
export function StationDetails({ station: s, fetchedAt, distance, onClose, onRefresh, variant, headingRef }: StationDetailsProps) {
  const standard = s.eBikes === null ? null : Math.max(0, s.bikes - s.eBikes);
  const unavailable = Math.max(0, s.totalDocks - s.bikes - s.emptyDocks);
  // TfL's per-station `modified` time moves when the counts change, so a quiet
  // station (e.g. overnight) can show an old time while still being current.
  // Shown as information, never as a staleness warning.
  const reported = s.reportedAt
    ? Date.parse(fetchedAt) - Date.parse(s.reportedAt) > 12 * 3_600_000
      ? formatLondonDateTime(s.reportedAt)
      : formatLondonTime(s.reportedAt)
    : null;

  return (
    <div className="flex flex-col">
      <div className="flex items-start gap-2">
        {variant === "panel" && (
          <button
            type="button"
            onClick={onClose}
            className="-ml-1 grid size-9 shrink-0 place-items-center rounded-lg text-n-600 hover:bg-n-100 hover:text-ink"
          >
            <Icon icon={ArrowLeft01Icon} className="size-5" label="Back to station list" />
          </button>
        )}
        <div className="min-w-0 flex-1 pt-1">
          <p className="eyebrow text-n-500">{s.area || "London"}</p>
          <h2 ref={headingRef} tabIndex={-1} className="mt-1 text-h3 text-ink outline-none">
            {s.name}
          </h2>
          {distance !== null && (
            <p className="mt-1 flex items-center gap-1 text-caption text-n-600">
              <Icon icon={Location01Icon} className="size-3.5" />
              {formatDistance(distance)} from you · straight line
            </p>
          )}
        </div>
        {variant === "drawer" && (
          <button
            type="button"
            onClick={onClose}
            className="-mr-1 grid size-9 shrink-0 place-items-center rounded-lg text-n-600 hover:bg-n-100 hover:text-ink"
          >
            <Icon icon={Cancel01Icon} className="size-5" label="Close station details" />
          </button>
        )}
      </div>

      {!s.operational ? (
        <p className="mt-4 flex gap-2 rounded-xl bg-n-100 px-3 py-2.5 text-ui text-n-700">
          <Icon icon={Alert02Icon} className="mt-0.5 size-4 text-n-600" />
          TfL lists this station as not in service. You can’t hire or return a bike here right now.
        </p>
      ) : (
        <dl className="mt-4 grid grid-cols-3 gap-2">
          <Stat
            label="Bikes"
            value={s.bikes}
            icon={Bicycle01Icon}
            level={availabilityLevel(s.bikes)}
            note={standard === null ? "E-bikes not reported" : `${standard} classic`}
          />
          <Stat
            label="E-bikes"
            value={s.eBikes}
            icon={FlashIcon}
            level={null}
            note={s.eBikes === null ? "Not reported" : "Included in bikes"}
          />
          <Stat
            label="Free docks"
            value={s.emptyDocks}
            icon={SquareParkingIcon}
            level={availabilityLevel(s.emptyDocks)}
            note={`of ${s.totalDocks} docks`}
          />
        </dl>
      )}

      {s.operational && unavailable > 0 && (
        <p className="mt-3 text-caption text-n-600">
          <span className="num">{unavailable}</span> {unavailable === 1 ? "dock is" : "docks are"} neither holding a bike nor free,
          usually because {unavailable === 1 ? "it is" : "they are"} out of service. TfL doesn’t say why.
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-n-200 pt-3">
        <LiveStatus fetchedAt={fetchedAt} onRefresh={onRefresh} />
        <CopyLink id={s.id} />
      </div>
      {reported && (
        <p className="mt-1 text-caption text-n-500">
          TfL last changed this station’s counts at <span className="num">{reported}</span>.
        </p>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  icon,
  level,
  note,
}: {
  label: string;
  value: number | null;
  icon: IconSvgElement;
  level: ReturnType<typeof availabilityLevel> | null;
  note: string;
}) {
  return (
    <div className={cn("rounded-xl px-3 py-2.5", level ? LEVEL_CLASS[level].wash : "bg-n-100")}>
      <dt className="flex items-center gap-1 text-caption font-semibold text-n-700">
        <Icon icon={icon} className="size-3.5" />
        {label}
      </dt>
      <dd className={cn("num mt-1 text-stat", level ? LEVEL_CLASS[level].ink : value === null ? "text-n-500" : "text-ink")}>{value ?? "–"}</dd>
      <dd className="mt-1 text-micro tracking-normal text-n-600">{note}</dd>
    </div>
  );
}

function CopyLink({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        const url = new URL(`/explore?station=${encodeURIComponent(id)}`, window.location.origin).toString();
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        } catch {
          window.prompt("Copy this link", url);
        }
      }}
      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-caption font-semibold text-ink hover:bg-n-100"
    >
      <Icon icon={copied ? Tick02Icon : Link01Icon} className={cn("size-3.5", copied && "text-green-ink")} />
      <span aria-live="polite">{copied ? "Link copied" : "Copy link"}</span>
    </button>
  );
}
