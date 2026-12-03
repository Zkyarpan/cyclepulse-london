"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap, MapGeoJSONFeature, StyleSpecification } from "maplibre-gl";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";

import type { LatLon } from "@/lib/explore/distance";
import { EMPTY_COLLECTION, MARKER_TOKENS, type StationFeatureCollection } from "@/lib/explore/map-features";
import type { MarkerLevel } from "@/lib/explore/filters";
import type { ResolvedTheme } from "@/lib/theme/theme";
import { cn } from "@/lib/utils";

/**
 * Base maps: OpenFreeMap's Positron (light) and Dark styles (OpenStreetMap data,
 * no API key, no cookies). Attribution is shown by the map's attribution control
 * and listed in DATA_ATTRIBUTION.md.
 */
const STYLE_URL: Record<ResolvedTheme, string> = {
  light: "https://tiles.openfreemap.org/styles/positron",
  dark: "https://tiles.openfreemap.org/styles/dark",
};
const LONDON: [number, number] = [-0.1276, 51.5072];
/** Greater London with a margin; keeps panning near the network. */
const MAX_BOUNDS: [[number, number], [number, number]] = [
  [-0.75, 51.2],
  [0.5, 51.8],
];
const FONT = ["Noto Sans Bold"];
const SOURCE = "stations";
const LAYERS = {
  clusters: "station-clusters",
  clusterCount: "station-cluster-count",
  stations: "stations",
  labels: "station-labels",
  selected: "station-selected",
  me: "me-dot",
  meAccuracy: "me-accuracy",
  lineWalk: "overlay-walk",
  lineCycle: "overlay-cycle",
  pins: "overlay-pins",
  pinLabels: "overlay-pin-labels",
} as const;

/**
 * Annotations drawn over the stations (used by the agent): numbered picks,
 * origin/destination pins, and straight-line journey legs. Legs are drawn as
 * straight segments on purpose: they are not routes.
 */
export interface MapOverlay {
  pins: { lat: number; lon: number; kind: "origin" | "destination" | "pick" | "alt"; label: string }[];
  legs: { from: LatLon; to: LatLon; mode: "walk" | "cycle" }[];
}

export type MapStatus = "loading" | "ready" | "unavailable";

export interface UserPosition extends LatLon {
  /** Reported accuracy radius in metres. */
  accuracy: number;
}

export interface StationMapHandle {
  /** Centre a station, zooming in to street level if needed. */
  focus(point: LatLon, opts?: { bottomInset?: number }): void;
  /** Fit the view to a set of points (e.g. the user and nearest stations). */
  fit(points: LatLon[], opts?: { bottomInset?: number }): void;
  zoomIn(): void;
  zoomOut(): void;
}

interface StationMapProps {
  ref?: Ref<StationMapHandle>;
  theme: ResolvedTheme;
  stations: StationFeatureCollection;
  overlay?: MapOverlay | null;
  selected: LatLon | null;
  user: UserPosition | null;
  onSelect: (id: string | null) => void;
  onStatusChange: (status: MapStatus) => void;
  className?: string;
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function token(name: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

/** MapLibre `match` expression over the marker level for one token role. */
function levelExpr(role: "fill" | "stroke" | "text"): ExpressionSpecification {
  const fallback = { fill: "#c5cbc2", stroke: "#646c63", text: "#3a4139" }[role];
  const expr: unknown[] = ["match", ["get", "level"]];
  for (const [level, tokens] of Object.entries(MARKER_TOKENS) as [MarkerLevel, (typeof MARKER_TOKENS)[MarkerLevel]][]) {
    expr.push(level, token(tokens[role], fallback));
  }
  expr.push(fallback);
  return expr as ExpressionSpecification;
}

function pointCollection(points: LatLon[], props: Record<string, unknown> = {}) {
  return {
    type: "FeatureCollection" as const,
    features: points.map((p) => ({
      type: "Feature" as const,
      geometry: { type: "Point" as const, coordinates: [p.lon, p.lat] },
      properties: props,
    })),
  };
}

/**
 * Pixel radius of `metres` at each zoom (Web Mercator), as an exponential zoom
 * expression, for the location accuracy halo.
 */
function metresToPixelsExpr(metres: number, lat: number): ExpressionSpecification {
  const metresPerPxAtZ0 = 156_543.03 * Math.cos((lat * Math.PI) / 180);
  const r0 = metres / metresPerPxAtZ0;
  return ["interpolate", ["exponential", 2], ["zoom"], 0, r0, 22, r0 * 2 ** 22];
}

/**
 * Interactive live map. Loads MapLibre on mount (client only), clusters stations
 * at city zoom and shows the relevant count on each marker at street zoom.
 * Station identity is never colour-alone: counts are printed on markers, empty
 * stations are hollow, and the list view carries everything in text.
 */
export function StationMap({ ref, theme, stations, overlay = null, selected, user, onSelect, onStatusChange, className }: StationMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const readyRef = useRef(false);
  // Latest props, read by the map's load handler and event listeners.
  const latest = useRef({ stations, overlay, selected, user, onSelect, onStatusChange });
  useEffect(() => {
    latest.current = { stations, overlay, selected, user, onSelect, onStatusChange };
  });

  useImperativeHandle(
    ref,
    () => ({
      focus(point, opts) {
        const map = mapRef.current;
        if (!map) return;
        map.easeTo({
          center: [point.lon, point.lat],
          zoom: Math.max(map.getZoom(), 15),
          padding: { top: 40, bottom: (opts?.bottomInset ?? 0) + 40, left: 40, right: 40 },
          duration: prefersReducedMotion() ? 0 : 600,
        });
      },
      fit(points, opts) {
        const map = mapRef.current;
        if (!map || points.length === 0) return;
        const lons = points.map((p) => p.lon);
        const lats = points.map((p) => p.lat);
        map.fitBounds(
          [
            [Math.min(...lons), Math.min(...lats)],
            [Math.max(...lons), Math.max(...lats)],
          ],
          {
            padding: { top: 72, bottom: (opts?.bottomInset ?? 0) + 72, left: 56, right: 56 },
            maxZoom: 16,
            duration: prefersReducedMotion() ? 0 : 700,
          },
        );
      },
      zoomIn() {
        mapRef.current?.zoomIn({ duration: prefersReducedMotion() ? 0 : 250 });
      },
      zoomOut() {
        mapRef.current?.zoomOut({ duration: prefersReducedMotion() ? 0 : 250 });
      },
    }),
    [],
  );

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | null = null;

    (async () => {
      let maplibre: typeof import("maplibre-gl");
      try {
        maplibre = await import("maplibre-gl");
      } catch {
        if (!cancelled) latest.current.onStatusChange("unavailable");
        return;
      }
      if (cancelled || !containerRef.current) return;
      maplibre.setWorkerUrl(`/vendor/maplibre-gl-worker-${maplibre.getVersion()}.mjs`);

      try {
        map = new maplibre.Map({
          container: containerRef.current,
          style: STYLE_URL[theme],
          transformStyle: (_previous, next) => tuneBaseStyle(next, theme),
          center: LONDON,
          zoom: 12.6,
          minZoom: 9,
          maxZoom: 18.5,
          maxBounds: MAX_BOUNDS,
          attributionControl: { compact: true, customAttribution: "Powered by TfL Open Data" },
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          fadeDuration: prefersReducedMotion() ? 0 : 200,
        });
      } catch {
        // No WebGL, or the context could not be created.
        latest.current.onStatusChange("unavailable");
        return;
      }
      mapRef.current = map;
      map.touchZoomRotate.disableRotation();
      map.keyboard.disableRotation();

      map.on("error", (e) => {
        // Before load this is the style or WebGL failing: the map can't work.
        // Afterwards it's usually a single tile; the map keeps working.
        if (!readyRef.current) {
          console.warn("[map] unavailable:", e.error?.message);
          latest.current.onStatusChange("unavailable");
        }
      });

      map.on("load", () => {
        if (!map) return;
        addStationLayers(map);
        readyRef.current = true;
        const { stations, overlay, selected, user } = latest.current;
        (map.getSource(SOURCE) as GeoJSONSource).setData(stations);
        setOverlay(map, overlay);
        setSelected(map, selected);
        setUser(map, user);
        latest.current.onStatusChange("ready");
      });

      const HIT = 12;
      const hits = (point: { x: number; y: number }): MapGeoJSONFeature[] => {
        if (!map || !readyRef.current) return [];
        return map.queryRenderedFeatures(
          [
            [point.x - HIT, point.y - HIT],
            [point.x + HIT, point.y + HIT],
          ],
          { layers: [LAYERS.clusters, LAYERS.stations] },
        );
      };
      const nearest = (point: { x: number; y: number }, features: MapGeoJSONFeature[]) => {
        let best: MapGeoJSONFeature | null = null;
        let bestD = Infinity;
        for (const f of features) {
          if (f.geometry.type !== "Point" || !map) continue;
          const [lon, lat] = f.geometry.coordinates;
          const p = map.project([lon, lat]);
          const d = (p.x - point.x) ** 2 + (p.y - point.y) ** 2;
          if (d < bestD) {
            bestD = d;
            best = f;
          }
        }
        return best;
      };

      map.on("click", async (e) => {
        if (!map) return;
        const f = nearest(e.point, hits(e.point));
        if (!f) {
          latest.current.onSelect(null);
          return;
        }
        if (f.layer.id === LAYERS.clusters && f.geometry.type === "Point") {
          const zoom = await (map.getSource(SOURCE) as GeoJSONSource).getClusterExpansionZoom(f.properties.cluster_id as number);
          map.easeTo({ center: f.geometry.coordinates as [number, number], zoom: zoom + 0.25, duration: prefersReducedMotion() ? 0 : 450 });
          return;
        }
        latest.current.onSelect(String(f.properties.id));
      });
      map.on("mousemove", (e) => {
        if (map) map.getCanvas().style.cursor = hits(e.point).length ? "pointer" : "";
      });
    })();

    return () => {
      cancelled = true;
      readyRef.current = false;
      map?.remove();
      mapRef.current = null;
    };
    // Recreated when the theme changes: the base style and token colours differ.
  }, [theme]);

  useEffect(() => {
    const map = mapRef.current;
    if (map && readyRef.current) setOverlay(map, overlay);
  }, [overlay]);

  useEffect(() => {
    const map = mapRef.current;
    if (map && readyRef.current) void (map.getSource(SOURCE) as GeoJSONSource | undefined)?.setData(stations);
  }, [stations]);

  useEffect(() => {
    const map = mapRef.current;
    if (map && readyRef.current) setSelected(map, selected);
  }, [selected]);

  useEffect(() => {
    const map = mapRef.current;
    if (map && readyRef.current) setUser(map, user);
  }, [user]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Live station map. Use the station list for a text alternative."
      className={cn("cp-map size-full", className)}
    />
  );
}

/**
 * Adjust the fetched base style before it is applied: brand-tinted land, parks
 * and water, and no road-shield layers (US/motorway shields are irrelevant here
 * and their filters log spec warnings).
 */
function tuneBaseStyle(style: StyleSpecification, theme: ResolvedTheme): StyleSpecification {
  const paint: Record<string, Record<string, string>> =
    theme === "light"
      ? {
          background: { "background-color": "#f3f4f0" },
          park: { "fill-color": "#e2ebdd" },
          landcover_wood: { "fill-color": "#dfe8da" },
          water: { "fill-color": "#cbd8db" },
          building: { "fill-color": "#ebece7" },
        }
      : {
          background: { "background-color": "#0f1513" },
          landuse_park: { "fill-color": "#16211b" },
          landcover_wood: { "fill-color": "#16211b" },
          water: { "fill-color": "#0b1a1f" },
          waterway: { "line-color": "#0b1a1f" },
          building: { "fill-color": "#141a17" },
        };
  return {
    ...style,
    layers: style.layers
      .filter((layer) => !layer.id.includes("shield"))
      .map((layer) => {
        if (!("paint" in layer) || !layer.paint) return layer;
        // Decorative fill patterns (e.g. "wood-pattern") are missing from some
        // OpenFreeMap sprites; flat tinted fills read better on a data map anyway.
        const rest: Record<string, unknown> = { ...layer.paint };
        delete rest["fill-pattern"];
        return { ...layer, paint: { ...rest, ...(paint[layer.id] ?? {}) } } as typeof layer;
      }),
  };
}

function addStationLayers(map: MapLibreMap) {
  const forest = token("--cp-forest", "#123d30");
  const canvas = token("--cp-canvas", "#f7f8f5");
  const white = token("--cp-n-0", "#ffffff");
  const me = token("--cp-me", "#2563eb");
  const walk = token("--cp-walk", "#5b6b8c");
  const ink = token("--cp-ink", "#111827");

  map.addSource(SOURCE, {
    type: "geojson",
    data: EMPTY_COLLECTION,
    cluster: true,
    // Cluster only when zoomed out past the default city view, so the opening
    // view shows every station's availability colour rather than bubbles.
    clusterRadius: 36,
    clusterMaxZoom: 11,
  });
  map.addSource("selected", { type: "geojson", data: pointCollection([]) });
  map.addSource("me", { type: "geojson", data: pointCollection([]) });

  map.addLayer({
    id: LAYERS.meAccuracy,
    type: "circle",
    source: "me",
    paint: { "circle-color": me, "circle-opacity": 0.1, "circle-stroke-color": me, "circle-stroke-opacity": 0.35, "circle-stroke-width": 1 },
  });
  map.addLayer({
    id: LAYERS.clusters,
    type: "circle",
    source: SOURCE,
    filter: ["has", "point_count"],
    paint: {
      "circle-color": forest,
      "circle-radius": ["step", ["get", "point_count"], 15, 10, 18, 40, 22, 100, 27],
      "circle-stroke-color": white,
      "circle-stroke-width": 2,
    },
  });
  map.addLayer({
    id: LAYERS.clusterCount,
    type: "symbol",
    source: SOURCE,
    filter: ["has", "point_count"],
    layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": FONT, "text-size": 12, "text-allow-overlap": true },
    paint: { "text-color": canvas },
  });
  map.addLayer({
    id: LAYERS.stations,
    type: "circle",
    source: SOURCE,
    filter: ["!", ["has", "point_count"]],
    paint: {
      "circle-color": levelExpr("fill"),
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, 4, 13.5, 6.5, 14.5, 10, 17, 13],
      "circle-stroke-color": levelExpr("stroke"),
      "circle-stroke-width": ["case", ["==", ["get", "level"], "none"], 2.5, 1.5],
    },
  });
  map.addLayer({
    id: LAYERS.labels,
    type: "symbol",
    source: SOURCE,
    filter: ["!", ["has", "point_count"]],
    minzoom: 14.3,
    layout: { "text-field": ["get", "label"], "text-font": FONT, "text-size": 11, "text-allow-overlap": true },
    paint: { "text-color": levelExpr("text") },
  });
  map.addLayer({
    id: LAYERS.selected,
    type: "circle",
    source: "selected",
    paint: {
      "circle-color": "rgba(0,0,0,0)",
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, 9, 13.5, 11, 14.5, 15, 17, 18],
      "circle-stroke-color": forest,
      "circle-stroke-width": 3,
    },
  });
  map.addSource("overlay-lines", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  map.addSource("overlay-pins", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  map.addLayer({
    id: LAYERS.lineWalk,
    type: "line",
    source: "overlay-lines",
    filter: ["==", ["get", "mode"], "walk"],
    layout: { "line-cap": "round" },
    paint: { "line-color": walk, "line-width": 2.5, "line-dasharray": [1, 2] },
  });
  map.addLayer({
    id: LAYERS.lineCycle,
    type: "line",
    source: "overlay-lines",
    filter: ["==", ["get", "mode"], "cycle"],
    layout: { "line-cap": "round" },
    paint: { "line-color": forest, "line-width": 3.5, "line-opacity": 0.9 },
  });
  map.addLayer({
    id: LAYERS.pins,
    type: "circle",
    source: "overlay-pins",
    paint: {
      "circle-color": ["match", ["get", "kind"], "pick", forest, "alt", white, "origin", me, ink],
      "circle-radius": ["match", ["get", "kind"], "pick", 13, "alt", 11, 8],
      "circle-stroke-color": ["match", ["get", "kind"], "alt", forest, white],
      "circle-stroke-width": ["match", ["get", "kind"], "alt", 2, 2.5],
    },
  });
  map.addLayer({
    id: LAYERS.pinLabels,
    type: "symbol",
    source: "overlay-pins",
    filter: ["in", ["get", "kind"], ["literal", ["pick", "alt"]]],
    layout: { "text-field": ["get", "label"], "text-font": FONT, "text-size": 12, "text-allow-overlap": true, "text-ignore-placement": true },
    paint: { "text-color": ["match", ["get", "kind"], "pick", canvas, forest] },
  });
  map.addLayer({
    id: LAYERS.me,
    type: "circle",
    source: "me",
    paint: { "circle-color": me, "circle-radius": 7, "circle-stroke-color": white, "circle-stroke-width": 2.5 },
  });
}

function setOverlay(map: MapLibreMap, overlay: MapOverlay | null) {
  const lines = {
    type: "FeatureCollection" as const,
    features: (overlay?.legs ?? []).map((l) => ({
      type: "Feature" as const,
      geometry: { type: "LineString" as const, coordinates: [[l.from.lon, l.from.lat], [l.to.lon, l.to.lat]] },
      properties: { mode: l.mode },
    })),
  };
  // Draw alternatives first so the main pick sits on top.
  const pins = [...(overlay?.pins ?? [])].sort((a, b) => Number(a.kind === "pick") - Number(b.kind === "pick"));
  void (map.getSource("overlay-lines") as GeoJSONSource | undefined)?.setData(lines);
  void (map.getSource("overlay-pins") as GeoJSONSource | undefined)?.setData({
    type: "FeatureCollection",
    features: pins.map((p) => ({ type: "Feature", geometry: { type: "Point", coordinates: [p.lon, p.lat] }, properties: { kind: p.kind, label: p.label } })),
  });
}

function setSelected(map: MapLibreMap, selected: LatLon | null) {
  void (map.getSource("selected") as GeoJSONSource | undefined)?.setData(pointCollection(selected ? [selected] : []));
}

function setUser(map: MapLibreMap, user: UserPosition | null) {
  void (map.getSource("me") as GeoJSONSource | undefined)?.setData(pointCollection(user ? [user] : []));
  if (user && map.getLayer(LAYERS.meAccuracy)) {
    // Cap the halo so a very coarse fix doesn't flood the map.
    map.setPaintProperty(LAYERS.meAccuracy, "circle-radius", metresToPixelsExpr(Math.min(user.accuracy, 2_000), user.lat));
  }
}
