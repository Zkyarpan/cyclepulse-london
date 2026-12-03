"use client";

import { Alert02Icon, LeftToRightListBulletIcon, Location01Icon, MapsIcon, MinusSignIcon, PlusSignIcon, Refresh01Icon } from "@hugeicons/core-free-icons";
import { AnimatePresence, motion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { BrandLoader } from "@/components/brand/brand-logo";
import { LiveStatus } from "@/components/live/live-status";
import { Icon } from "@/components/ui/icon";
import { formatLondonTime } from "@/lib/format";
import { distanceMetres, formatDistance } from "@/lib/explore/distance";
import { matchesFilters, rankStations, type ExploreFilters } from "@/lib/explore/filters";
import { toStationFeatures } from "@/lib/explore/map-features";
import { exploreQuery, parseExploreParams } from "@/lib/explore/params";
import { matchScore, normalise } from "@/lib/search";
import type { CompactNetwork, CompactStation } from "@/lib/tfl/compact";
import { loadStations } from "@/lib/tfl/station-store";
import { useResolvedTheme } from "@/lib/theme/theme";
import { cn } from "@/lib/utils";

import { ExploreControls } from "./explore-controls";
import { MapLegend } from "./map-legend";
import { StationDetails } from "./station-details";
import { StationList } from "./station-list";
import { StationMap, type MapStatus, type StationMapHandle, type UserPosition } from "./station-map";

const REFRESH_MS = 60_000;
/** Beyond this, the user is clearly outside the cycle hire area. */
const FAR_FROM_NETWORK_M = 3_000;

type NetState =
  | { status: "loading" }
  | { status: "ready"; data: CompactNetwork; refreshFailed: boolean }
  | { status: "error" };

type LocateError = "denied" | "unavailable" | "timeout" | "unsupported";
type LocState = { status: "idle" } | { status: "locating" } | { status: "ok"; pos: UserPosition } | { status: "error"; reason: LocateError };

const LOCATE_COPY: Record<LocateError, string> = {
  denied: "Location access is off for this site. You can turn it on in your browser settings, or search for a station instead.",
  unavailable: "Your location couldn’t be found. Check location services and try again.",
  timeout: "Finding your location took too long. Try again.",
  unsupported: "This browser can’t share your location. Search for a station instead.",
};

function subscribeMedia(query: string) {
  return (cb: () => void) => {
    const mql = window.matchMedia(query);
    mql.addEventListener("change", cb);
    return () => mql.removeEventListener("change", cb);
  };
}
const DESKTOP = "(min-width: 768px)";
const subscribeDesktop = subscribeMedia(DESKTOP);

function useIsDesktop() {
  return useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP).matches,
    () => true,
  );
}

function canGeolocate() {
  return typeof navigator !== "undefined" && "geolocation" in navigator;
}

/**
 * The /explore experience. Live data comes from /api/stations (served from the
 * shared 60 s server cache) and refreshes every minute while the tab is visible.
 * Location is requested only on a user action, stays in the browser, and is used
 * only for straight-line distances.
 */
export function Explorer() {
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  const isDesktop = useIsDesktop();
  const theme = useResolvedTheme();

  // ── State, seeded from the URL ──────────────────────────────────────────
  const [initial] = useState(() => parseExploreParams(searchParams));
  const [filters, setFilters] = useState<ExploreFilters>(initial.filters);
  const [selectedId, setSelectedId] = useState<string | null>(initial.station);
  const [loc, setLoc] = useState<LocState>(() =>
    initial.locate ? (canGeolocate() ? { status: "locating" } : { status: "error", reason: "unsupported" }) : { status: "idle" },
  );
  const [locateRequest, setLocateRequest] = useState(initial.locate && canGeolocate() ? 1 : 0);
  const [net, setNet] = useState<NetState>({ status: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const [mapStatus, setMapStatus] = useState<MapStatus>("loading");
  const [view, setView] = useState<"map" | "list">("map");
  const [listQuery, setListQuery] = useState("");

  // The command palette navigates to /explore?… while this page is open. Adopt
  // URL changes that didn't come from our own replaceState below.
  const [seenQuery, setSeenQuery] = useState(query);
  if (query !== seenQuery) {
    setSeenQuery(query);
    const ours = exploreQuery({ station: selectedId, filters }).replace(/^\?/, "");
    if (query !== ours) {
      const next = parseExploreParams(searchParams);
      setFilters(next.filters);
      setSelectedId(next.station);
      if (next.station) setView("map");
      if (next.locate) {
        if (canGeolocate()) {
          setLoc({ status: "locating" });
          setLocateRequest((n) => n + 1);
        } else {
          setLoc({ status: "error", reason: "unsupported" });
        }
      }
    }
  }

  // Mirror state into the URL (shareable; no history entries per click).
  useEffect(() => {
    const next = exploreQuery({ station: selectedId, filters });
    if (window.location.search !== next) {
      window.history.replaceState(null, "", `${window.location.pathname}${next}`);
    }
  }, [selectedId, filters]);

  // ── Live data ───────────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    const run = async (fresh: boolean) => {
      try {
        const data = await loadStations({ fresh });
        if (!cancelled) setNet({ status: "ready", data, refreshFailed: false });
      } catch {
        if (!cancelled) setNet((prev) => (prev.status === "ready" ? { ...prev, refreshFailed: true } : { status: "error" }));
      }
    };
    void run(reloadKey > 0);
    const tick = () => {
      if (document.visibilityState === "visible") void run(true);
    };
    const id = window.setInterval(tick, REFRESH_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [reloadKey]);

  const retry = useCallback(() => {
    setNet((prev) => (prev.status === "error" ? { status: "loading" } : prev));
    setReloadKey((k) => k + 1);
  }, []);

  const stations = useMemo(() => (net.status === "ready" ? net.data.stations : []), [net]);
  const byId = useMemo(() => new Map(stations.map((s) => [s.id, s])), [stations]);
  const selected: CompactStation | null = selectedId ? (byId.get(selectedId) ?? null) : null;
  const userPos = loc.status === "ok" ? loc.pos : null;

  const filtered = useMemo(() => stations.filter((s) => matchesFilters(s, filters)), [stations, filters]);
  const features = useMemo(() => toStationFeatures(stations, filters), [stations, filters]);
  const ranked = useMemo(() => {
    const q = normalise(listQuery.trim());
    const matching = q ? filtered.filter((s) => matchScore(s, q) >= 0) : filtered;
    return rankStations(matching, userPos);
  }, [filtered, listQuery, userPos]);

  const nearestAny = useMemo(() => {
    if (!userPos || stations.length === 0) return null;
    return Math.min(...stations.map((s) => distanceMetres(userPos, s)));
  }, [stations, userPos]);

  // ── Map coordination ────────────────────────────────────────────────────
  const mapRef = useRef<StationMapHandle>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const mapReady = mapStatus === "ready";
  const bottomInset = useCallback(() => (isDesktop ? 0 : (drawerRef.current?.offsetHeight ?? 0)), [isDesktop]);

  // Centre the selected station once it and the map are available.
  const selectedLat = selected?.lat;
  const selectedLon = selected?.lon;
  useEffect(() => {
    if (!mapReady || selectedLat === undefined || selectedLon === undefined) return;
    mapRef.current?.focus({ lat: selectedLat, lon: selectedLon }, { bottomInset: bottomInset() });
  }, [mapReady, selectedId, selectedLat, selectedLon, bottomInset]);

  // After a successful locate, frame the user and the nearest few matching stations (once).
  const fitPending = useRef(false);
  useEffect(() => {
    if (!fitPending.current || !userPos || !mapReady || filtered.length === 0) return;
    fitPending.current = false;
    const nearest = rankStations(filtered, userPos).slice(0, 3);
    if (nearest[0] && nearest[0].distance !== null && nearest[0].distance > FAR_FROM_NETWORK_M) return;
    mapRef.current?.fit([userPos, ...nearest.map((r) => r.station)], { bottomInset: bottomInset() });
  }, [userPos, mapReady, filtered, bottomInset]);

  // ── Geolocation (one-off, on request) ───────────────────────────────────
  useEffect(() => {
    if (locateRequest === 0) return;
    let cancelled = false;
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (cancelled) return;
        fitPending.current = true;
        setLoc({ status: "ok", pos: { lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy } });
      },
      (err) => {
        if (cancelled) return;
        const reason: LocateError =
          err.code === err.PERMISSION_DENIED ? "denied" : err.code === err.TIMEOUT ? "timeout" : "unavailable";
        setLoc({ status: "error", reason });
      },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 30_000 },
    );
    return () => {
      cancelled = true;
    };
  }, [locateRequest]);

  const locate = useCallback(() => {
    if (!canGeolocate()) {
      setLoc({ status: "error", reason: "unsupported" });
      return;
    }
    setLoc({ status: "locating" });
    setLocateRequest((n) => n + 1);
  }, []);

  // ── Selection ───────────────────────────────────────────────────────────
  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    if (id) setView("map");
  }, []);

  const closeDetails = useCallback(() => {
    const id = selectedId;
    setSelectedId(null);
    // Return focus to the list entry the user came from, if it's on screen.
    if (id) requestAnimationFrame(() => document.getElementById(`station-item-${id}`)?.focus());
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("[role=dialog]")) closeDetails();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, closeDetails]);

  // Move focus to the details heading when the desktop panel opens from the list.
  useEffect(() => {
    if (selected && isDesktop && document.activeElement?.id?.startsWith("station-item-")) headingRef.current?.focus();
  }, [selected, isDesktop]);

  // ── Render ──────────────────────────────────────────────────────────────
  const fetchedAt = net.status === "ready" ? net.data.fetchedAt : null;
  const missingStation = net.status === "ready" && selectedId !== null && !selected;
  const details = selected && fetchedAt && (
    <StationDetails
      station={selected}
      fetchedAt={fetchedAt}
      distance={userPos ? distanceMetres(userPos, selected) : null}
      onClose={closeDetails}
      onRefresh={retry}
      variant={isDesktop ? "panel" : "drawer"}
      headingRef={headingRef}
    />
  );

  return (
    <div className="flex h-[calc(100dvh-var(--cp-tabbar-h)-var(--cp-safe-bottom))] flex-col md:h-dvh md:flex-row">
      {/* Sidebar (≥ md) · header + list view (< md) */}
      <aside
        aria-label="Stations"
        className={cn(
          "z-10 flex flex-col border-n-200 bg-n-0 md:w-[392px] md:shrink-0 md:border-r lg:w-[420px]",
          view === "list" ? "min-h-0 flex-1" : "border-b md:min-h-0",
        )}
      >
        <header className="pt-safe border-b border-n-200 px-4 pt-3 pb-3 md:pt-5">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-h3 text-ink md:text-[1.375rem]">Explore</h1>
            {fetchedAt ? (
              <LiveStatus fetchedAt={fetchedAt} onRefresh={retry} />
            ) : (
              <span className="text-caption text-n-500">{net.status === "error" ? "TfL data unavailable" : "Loading live data…"}</span>
            )}
          </div>
          <ExploreControls
            filters={filters}
            onChange={setFilters}
            onLocate={locate}
            locating={loc.status === "locating"}
            located={loc.status === "ok"}
            className="-mx-4 mt-3 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] md:flex-wrap md:overflow-visible"
          />
          {loc.status === "error" && (
            <p role="status" className="mt-3 flex gap-2 text-caption text-n-700">
              <Icon icon={Alert02Icon} className="mt-0.5 size-4 text-low-ink" />
              {LOCATE_COPY[loc.reason]}
            </p>
          )}
          {userPos && nearestAny !== null && nearestAny > FAR_FROM_NETWORK_M && (
            <p role="status" className="mt-3 flex gap-2 text-caption text-n-700">
              <Icon icon={Location01Icon} className="mt-0.5 size-4 text-n-500" />
              You’re about {formatDistance(nearestAny)} (straight line) from the nearest docking station, outside the cycle hire area.
            </p>
          )}
          {net.status === "ready" && net.refreshFailed && (
            <p role="status" className="mt-3 flex gap-2 text-caption text-low-ink">
              <Icon icon={Alert02Icon} className="mt-0.5 size-4" />
              Couldn’t refresh. Showing TfL data from {formatLondonTime(net.data.fetchedAt)}.
            </p>
          )}
        </header>

        <div className={cn("min-h-0 flex-1 flex-col", view === "list" ? "flex" : "hidden md:flex")}>
          {isDesktop && details ? (
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{details}</div>
          ) : net.status === "ready" ? (
            <StationList
              items={ranked}
              filters={filters}
              query={listQuery}
              onQueryChange={setListQuery}
              onSelect={select}
              byDistance={userPos !== null}
              totalStations={stations.length}
            />
          ) : (
            <DataState status={net.status} onRetry={retry} />
          )}
          <p className="border-t border-n-200 px-4 pt-2.5 pb-[4.75rem] text-caption text-n-500 md:pb-2.5">
            Powered by TfL Open Data. Distances are straight-line, not walking routes.
          </p>
        </div>
      </aside>

      {/* Map */}
      <section aria-label="Map" className={cn("relative min-h-0 flex-1 bg-n-100", view === "list" && "hidden md:block")}>
        {mapStatus === "unavailable" ? (
          <div className="grid size-full place-items-center p-6 text-center">
            <div className="max-w-sm">
              <Icon icon={MapsIcon} className="mx-auto size-8 text-n-400" />
              <p className="mt-3 text-ui font-semibold text-ink">The map couldn’t load</p>
              <p className="mt-1 text-caption text-n-600">
                Your browser may not support WebGL, or the map tiles are unreachable. The station list still has every live count.
              </p>
              <button
                type="button"
                onClick={() => setView("list")}
                className="mt-4 h-10 rounded-xl bg-forest px-4 text-ui font-semibold text-on-accent md:hidden"
              >
                Show station list
              </button>
            </div>
          </div>
        ) : (
          <StationMap
            ref={mapRef}
            theme={theme}
            stations={features}
            selected={selected}
            user={userPos}
            onSelect={select}
            onStatusChange={setMapStatus}
          />
        )}

        {mapStatus === "loading" && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <BrandLoader label="Loading map" />
          </div>
        )}

        {/* Data status over the map */}
        {mapStatus !== "unavailable" && net.status !== "ready" && (
          <div className="absolute inset-x-3 top-3 flex justify-center">
            {net.status === "loading" ? (
              <span className="rounded-full bg-n-0/95 px-3 py-1.5 text-caption font-medium text-n-700 shadow-float">Loading live availability…</span>
            ) : (
              <div role="alert" className="max-w-sm rounded-xl bg-n-0 px-4 py-3 text-caption text-n-700 shadow-float">
                <p className="font-semibold text-ink">Live availability is unavailable</p>
                <p className="mt-0.5">TfL’s feed couldn’t be reached. We don’t show old or estimated counts in its place.</p>
                <button type="button" onClick={retry} className="mt-2 inline-flex items-center gap-1.5 font-semibold text-forest hover:underline">
                  <Icon icon={Refresh01Icon} className="size-3.5" />
                  Try again
                </button>
              </div>
            )}
          </div>
        )}
        {missingStation && (
          <div className="absolute inset-x-3 top-3 flex justify-center">
            <p role="status" className="max-w-sm rounded-xl bg-n-0 px-4 py-3 text-caption text-n-700 shadow-float">
              That station isn’t in TfL’s live feed right now. It may have been removed or renamed.
            </p>
          </div>
        )}

        {mapReady && (
          <MapLegend filters={filters} defaultOpen={isDesktop} className="absolute top-3 left-3 w-max max-w-[calc(100%-5rem)]" />
        )}

        {mapReady && !(selected && !isDesktop) && (
          <div className="absolute right-3 bottom-20 flex flex-col gap-2 md:bottom-10">
            <MapButton label="Show my location" onClick={locate} active={loc.status === "ok"} busy={loc.status === "locating"} icon={Location01Icon} />
            <div className="flex flex-col overflow-hidden rounded-xl bg-n-0 shadow-float">
              <MapButton label="Zoom in" onClick={() => mapRef.current?.zoomIn()} icon={PlusSignIcon} grouped />
              <span className="h-px bg-n-200" aria-hidden />
              <MapButton label="Zoom out" onClick={() => mapRef.current?.zoomOut()} icon={MinusSignIcon} grouped />
            </div>
          </div>
        )}

        {/* Mobile: switch to the list */}
        {!selected && (
          <button
            type="button"
            onClick={() => setView("list")}
            className="absolute bottom-20 left-1/2 inline-flex h-11 -translate-x-1/2 items-center gap-2 rounded-full bg-forest px-5 text-ui font-semibold text-on-accent shadow-float md:hidden"
          >
            <Icon icon={LeftToRightListBulletIcon} className="size-4 text-lime" />
            List
          </button>
        )}

        {/* Mobile: station drawer */}
        <AnimatePresence>
          {!isDesktop && details && (
            <motion.div
              ref={drawerRef}
              key="drawer"
              role="dialog"
              aria-modal="false"
              aria-label={`${selected.name} station details`}
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 32, stiffness: 320 }}
              className="absolute inset-x-0 bottom-0 z-20 max-h-[70%] overflow-y-auto rounded-t-2xl bg-n-0 px-4 pt-2 pb-4 shadow-lg"
            >
              <span className="mx-auto mb-2 block h-1 w-9 rounded-full bg-n-300" aria-hidden />
              {details}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Mobile: back to the map from the list */}
      {view === "list" && (
        <button
          type="button"
          onClick={() => setView("map")}
          className="fixed bottom-[calc(var(--cp-tabbar-h)+var(--cp-safe-bottom)+1rem)] left-1/2 z-30 inline-flex h-11 -translate-x-1/2 items-center gap-2 rounded-full bg-forest px-5 text-ui font-semibold text-on-accent shadow-float md:hidden"
        >
          <Icon icon={MapsIcon} className="size-4 text-lime" />
          Map
        </button>
      )}
    </div>
  );
}

function DataState({ status, onRetry }: { status: "loading" | "error"; onRetry: () => void }) {
  if (status === "loading") {
    return (
      <div className="space-y-2 px-4 py-4" aria-busy="true" aria-label="Loading stations">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="h-12 rounded-xl bg-n-100 motion-safe:animate-skeleton" />
        ))}
      </div>
    );
  }
  return (
    <div role="alert" className="px-4 py-10 text-center">
      <p className="text-ui font-semibold text-ink">Live availability is unavailable</p>
      <p className="mt-1 text-caption text-n-600">TfL’s feed couldn’t be reached. We don’t show old or estimated counts in its place.</p>
      <button type="button" onClick={onRetry} className="mt-4 h-10 rounded-xl bg-forest px-4 text-ui font-semibold text-on-accent">
        Try again
      </button>
    </div>
  );
}

function MapButton({
  label,
  onClick,
  icon,
  active,
  busy,
  grouped,
}: {
  label: string;
  onClick: () => void;
  icon: Parameters<typeof Icon>[0]["icon"];
  active?: boolean;
  busy?: boolean;
  grouped?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-pressed={active === undefined ? undefined : active}
      className={cn(
        "grid size-11 place-items-center text-ink transition-colors hover:bg-n-50 disabled:opacity-70",
        !grouped && "rounded-xl bg-n-0 shadow-float",
        active && "text-me",
      )}
    >
      <Icon icon={icon} className={cn("size-5", busy && "motion-safe:animate-pulse")} label={label} />
    </button>
  );
}
