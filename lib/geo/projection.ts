/**
 * Lightweight equirectangular projection for the stylised network views
 * (landing-page network map, Open Graph image). Not a substitute for a real
 * web map; it is accurate enough at city scale for illustrative plots.
 *
 * Kept free of runtime TypeScript-only syntax so Node can run it directly.
 */

export interface GeoBounds {
  south: number;
  north: number;
  west: number;
  east: number;
}

/** Fixed frame around the cycle hire network (live extent ≈ 51.453–51.549 N, 0.237 W–0.005 E). */
export const LONDON_NETWORK_BOUNDS: GeoBounds = {
  south: 51.4485,
  north: 51.5535,
  west: -0.2445,
  east: 0.0125,
};

/**
 * Width / height ratio of the bounds once longitude is scaled by cos(latitude),
 * so circles stay circular and distances look right.
 */
export function aspectRatio(b: GeoBounds): number {
  const midLat = ((b.north + b.south) / 2) * (Math.PI / 180);
  return ((b.east - b.west) * Math.cos(midLat)) / (b.north - b.south);
}

export function project(
  lat: number,
  lon: number,
  b: GeoBounds,
  width: number,
  height: number,
): [number, number] {
  const x = ((lon - b.west) / (b.east - b.west)) * width;
  const y = ((b.north - lat) / (b.north - b.south)) * height;
  return [x, y];
}

/** Smooth an open polyline into an SVG path using Catmull–Rom splines. */
export function smoothPath(points: ReadonlyArray<readonly [number, number]>, tension = 0.5): string {
  if (points.length < 2) return "";
  const p = points;
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] ?? p[i];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[i + 2] ?? p2;
    const t = tension / 3;
    const c1x = p1[0] + (p2[0] - p0[0]) * t;
    const c1y = p1[1] + (p2[1] - p0[1]) * t;
    const c2x = p2[0] - (p3[0] - p1[0]) * t;
    const c2y = p2[1] - (p3[1] - p1[1]) * t;
    d += `C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}
