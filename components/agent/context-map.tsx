"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { StationMap, type MapStatus, type StationMapHandle } from "@/components/explore/station-map";
import { overlayForRun } from "@/lib/agent/overlay";
import type { Run } from "@/lib/agent/types";
import { DEFAULT_FILTERS } from "@/lib/explore/filters";
import { toStationFeatures } from "@/lib/explore/map-features";
import type { CompactNetwork } from "@/lib/tfl/compact";
import { loadStations } from "@/lib/tfl/station-store";
import { useResolvedTheme } from "@/lib/theme/theme";
import { cn } from "@/lib/utils";

export interface MapFocus {
  runId: string;
  stationId?: string;
  /** Changes on every request, so asking twice re-centres. */
  nonce: number;
}

/**
 * The agent's live map: every station's current availability underneath, and
 * the focused answer (picks, pins, straight-line legs) on top.
 */
export function ContextMap({ run, focus, className }: { run: Run | null; focus: MapFocus | null; className?: string }) {
  const theme = useResolvedTheme();
  const mapRef = useRef<StationMapHandle>(null);
  const [status, setStatus] = useState<MapStatus>("loading");
  const [network, setNetwork] = useState<CompactNetwork | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      loadStations()
        .then((n) => !cancelled && setNetwork(n))
        .catch(() => {
          // The base layer is context only; answers carry their own data and errors.
        });
    void load();
    const id = window.setInterval(() => document.visibilityState === "visible" && void load(), 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  const purposeDocks = run?.blocks.some((b) => b.type === "recommendations" && b.purpose === "return") ?? false;
  const features = useMemo(
    () => toStationFeatures(network?.stations ?? [], { ...DEFAULT_FILTERS, mode: purposeDocks ? "docks" : "bikes" }),
    [network, purposeDocks],
  );
  const overlay = useMemo(() => overlayForRun(run), [run]);

  // Frame the answer when it arrives, or a single station when asked.
  useEffect(() => {
    if (status !== "ready" || !overlay) return;
    const station = focus?.stationId ? network?.stations.find((s) => s.id === focus.stationId) : null;
    if (station) mapRef.current?.focus(station);
    else mapRef.current?.fit(overlay.frame);
  }, [status, overlay, focus, network]);

  return (
    <div className={cn("relative size-full bg-n-100", className)}>
      {status === "unavailable" ? (
        <div className="grid size-full place-items-center p-6 text-center text-caption text-n-600">
          The map couldn’t load here (WebGL or map tiles unavailable). Answers in the conversation are unaffected.
        </div>
      ) : (
        <StationMap ref={mapRef} theme={theme} stations={features} overlay={overlay} selected={null} user={null} onSelect={() => {}} onStatusChange={setStatus} />
      )}
      {overlay && overlay.legs.length > 0 && status === "ready" && (
        <p className="pointer-events-none absolute top-3 left-3 rounded-lg bg-n-0/95 px-2.5 py-1.5 text-micro tracking-normal text-n-700 shadow-float">
          <span className="mr-1.5 inline-block h-0.5 w-4 align-middle" style={{ background: "var(--cp-forest)" }} aria-hidden />
          cycle
          <span className="mr-1.5 ml-3 inline-block w-4 border-t-2 border-dotted align-middle" style={{ borderColor: "var(--cp-walk)" }} aria-hidden />
          walk · straight lines, not routes
        </p>
      )}
    </div>
  );
}
