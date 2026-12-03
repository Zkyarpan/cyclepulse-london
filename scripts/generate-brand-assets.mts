/**
 * Generates every CyclePulse brand asset from lib/brand/geometry.ts.
 *
 *   npm run brand:generate
 *
 * Outputs
 *   public/brand/*.svg           logomark + horizontal logo (brand, mono, inverted) and app tile
 *   app/icon.svg                 SVG favicon (micro optical size)
 *   app/favicon.ico              16/32/48 px ICO fallback
 *   app/apple-icon.png           180 px Apple touch icon (full bleed; iOS applies its own mask)
 *   public/icons/*.png           PWA icons (192, 512, maskable 512)
 *   app/opengraph-image.png      1200×630 social preview (+ twitter-image.png)
 *
 * The wordmark is converted to outlines with opentype.js so the SVG files render
 * identically without Manrope installed. The Open Graph image plots real docking
 * station *locations* from the TfL BikePoint API (no availability figures);
 * if the API is unreachable the image is generated without the station layer.
 *
 * Node runs this file directly (TypeScript type stripping, Node ≥ 22.18).
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  BRAND_COLORS,
  MARK_FULL,
  MARK_MICRO,
  MARK_TONES,
  MARK_VIEWBOX,
  TILE,
  WORDMARK,
  type MarkGeometry,
} from "../lib/brand/geometry.ts";
import { LONDON_NETWORK_BOUNDS, aspectRatio, project, smoothPath } from "../lib/geo/projection.ts";
import { THAMES_WAYPOINTS } from "../lib/geo/thames.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(root, "package.json"));
const sharp = require("sharp") as (typeof import("sharp"))["default"];
const opentype = require("opentype.js") as typeof import("opentype.js");

type Font = ReturnType<typeof opentype.parse>;

async function loadFont(weight: number): Promise<Font> {
  const file = join(root, `node_modules/@fontsource/manrope/files/manrope-latin-${weight}-normal.woff`);
  const buf = await readFile(file);
  return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}

type PathCommand = { type: string; x?: number; y?: number; x1?: number; y1?: number; x2?: number; y2?: number };

/**
 * Serialise glyph commands ourselves: opentype.js 2.0.0's toPathData rounding
 * occasionally emits "NaN" control points, which truncates rendering in librsvg.
 */
function serialise(commands: PathCommand[]): string {
  const n = (v: number | undefined) => {
    if (v === undefined || !Number.isFinite(v)) throw new Error("Non-finite glyph coordinate");
    return Number(v.toFixed(2)).toString();
  };
  return commands
    .map((c) => {
      switch (c.type) {
        case "M":
        case "L":
          return `${c.type}${n(c.x)} ${n(c.y)}`;
        case "Q":
          return `Q${n(c.x1)} ${n(c.y1)} ${n(c.x)} ${n(c.y)}`;
        case "C":
          return `C${n(c.x1)} ${n(c.y1)} ${n(c.x2)} ${n(c.y2)} ${n(c.x)} ${n(c.y)}`;
        case "Z":
          return "Z";
        default:
          throw new Error(`Unknown path command ${c.type}`);
      }
    })
    .join("");
}

/** Outline a string with manual tracking + kerning. Returns path data and advance width. */
function outline(font: Font, text: string, x: number, baseline: number, size: number, trackingEm = 0) {
  const glyphs = font.stringToGlyphs(text);
  const scale = size / font.unitsPerEm;
  let cursor = x;
  let d = "";
  glyphs.forEach((g, i) => {
    d += serialise(g.getPath(cursor, baseline, size).commands as PathCommand[]);
    const kern = i < glyphs.length - 1 ? font.getKerningValue(g, glyphs[i + 1]) : 0;
    cursor += ((g.advanceWidth ?? 0) + kern) * scale + (i < glyphs.length - 1 ? trackingEm * size : 0);
  });
  return { d, width: cursor - x };
}

function markGroup(m: MarkGeometry, tone: { c: string; pulse: string; dot: string }, transform = "") {
  return `<g${transform ? ` transform="${transform}"` : ""} fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="${m.stroke}"><path d="${m.c}" stroke="${tone.c}"/><path d="${m.pulse}" stroke="${tone.pulse}"/><circle cx="${m.dot[0]}" cy="${m.dot[1]}" r="${m.dot[2]}" fill="${tone.dot}" stroke="none"/></g>`;
}

const MONO_STATIC = { c: BRAND_COLORS.ink, pulse: BRAND_COLORS.ink, dot: BRAND_COLORS.ink };

function markSvg(m: MarkGeometry, tone: { c: string; pulse: string; dot: string }, title = "CyclePulse") {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${MARK_VIEWBOX}" role="img" aria-label="${title}"><title>${title}</title>${markGroup(m, tone)}</svg>\n`;
}

/** Rounded forest tile with the inverted mark. `bleed` fills the square (maskable / Apple). */
function tileSvg(m: MarkGeometry, size: number, opts: { bleed?: boolean; markScale?: number } = {}) {
  const s = opts.markScale ?? TILE.markScale;
  const bg = opts.bleed
    ? `<rect width="32" height="32" fill="${TILE.fill}"/>`
    : `<rect width="32" height="32" rx="${TILE.radius}" fill="${TILE.fill}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${MARK_VIEWBOX}">${bg}${markGroup(m, MARK_TONES.inverted, `translate(16 16) scale(${s}) translate(-16 -16)`)}</svg>`;
}

function icoFromPngs(pngs: { size: number; data: Buffer }[]): Buffer {
  const header = Buffer.alloc(6 + 16 * pngs.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = header.length;
  pngs.forEach((p, i) => {
    const e = 6 + i * 16;
    header.writeUInt8(p.size >= 256 ? 0 : p.size, e);
    header.writeUInt8(p.size >= 256 ? 0 : p.size, e + 1);
    header.writeUInt8(0, e + 2);
    header.writeUInt8(0, e + 3);
    header.writeUInt16LE(1, e + 4);
    header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(p.data.length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += p.data.length;
  });
  return Buffer.concat([header, ...pngs.map((p) => p.data)]);
}

async function png(svg: string, size: number, out?: string) {
  const buf = await sharp(Buffer.from(svg), { density: 384 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();
  if (out) await writeFile(out, buf);
  return buf;
}

async function stationLocations(): Promise<[number, number][]> {
  try {
    const res = await fetch("https://api.tfl.gov.uk/BikePoint", { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { lat: number; lon: number }[];
    return data.filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lon)).map((s) => [s.lat, s.lon]);
  } catch (error) {
    console.warn(`  ! station locations unavailable (${(error as Error).message}); OG image will omit them`);
    return [];
  }
}

async function main() {
  const [bold, semibold] = await Promise.all([loadFont(700), loadFont(600)]);
  await mkdir(join(root, "public/brand"), { recursive: true });
  await mkdir(join(root, "public/icons"), { recursive: true });

  // ── Logomark ───────────────────────────────────────────────────────────────
  const brandDir = join(root, "public/brand");
  await writeFile(join(brandDir, "cyclepulse-mark.svg"), markSvg(MARK_FULL, MARK_TONES.brand));
  await writeFile(join(brandDir, "cyclepulse-mark-mono.svg"), markSvg(MARK_FULL, MONO_STATIC));
  await writeFile(join(brandDir, "cyclepulse-mark-inverted.svg"), markSvg(MARK_FULL, MARK_TONES.inverted));
  await writeFile(join(brandDir, "cyclepulse-app-icon.svg"), tileSvg(MARK_FULL, 512).replace(/ width="512" height="512"/, "") + "\n");

  // ── Horizontal logo: mark (40 high) + outlined wordmark ────────────────────
  // Cap height of the wordmark = 50% of the mark height, optically centred.
  const markH = 40;
  const capRatio = (bold.tables.os2?.sCapHeight ?? 0.72 * bold.unitsPerEm) / bold.unitsPerEm;
  const fontSize = (markH * 0.5) / capRatio;
  const baseline = markH / 2 + (markH * 0.5) / 2;
  const gap = 10;
  const word = outline(bold, WORDMARK, markH + gap, baseline, fontSize, -0.025);
  const logoW = Math.ceil(markH + gap + word.width + 1);
  const logo = (tone: { c: string; pulse: string; dot: string }, text: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${logoW} ${markH}" role="img" aria-label="CyclePulse"><title>CyclePulse</title>${markGroup(MARK_FULL, tone, `scale(${markH / 32})`)}<path d="${word.d}" fill="${text}"/></svg>\n`;
  await writeFile(join(brandDir, "cyclepulse-logo.svg"), logo(MARK_TONES.brand, BRAND_COLORS.ink));
  await writeFile(join(brandDir, "cyclepulse-logo-mono.svg"), logo(MONO_STATIC, BRAND_COLORS.ink));
  await writeFile(join(brandDir, "cyclepulse-logo-inverted.svg"), logo(MARK_TONES.inverted, BRAND_COLORS.canvas));

  // ── Favicons ───────────────────────────────────────────────────────────────
  await writeFile(join(root, "app/icon.svg"), tileSvg(MARK_MICRO, 32, { markScale: 0.86 }).replace(/ width="32" height="32"/, "") + "\n");
  const icoSizes = [16, 32, 48];
  const icoPngs = await Promise.all(
    icoSizes.map(async (size) => ({ size, data: await png(tileSvg(size <= 32 ? MARK_MICRO : MARK_FULL, size, { markScale: 0.86 }), size) })),
  );
  await writeFile(join(root, "app/favicon.ico"), icoFromPngs(icoPngs));

  // ── Apple + PWA icons ──────────────────────────────────────────────────────
  await png(tileSvg(MARK_FULL, 180, { bleed: true, markScale: 0.66 }), 180, join(root, "app/apple-icon.png"));
  await png(tileSvg(MARK_FULL, 192), 192, join(root, "public/icons/icon-192.png"));
  await png(tileSvg(MARK_FULL, 512), 512, join(root, "public/icons/icon-512.png"));
  // Maskable: keep the mark inside the 80% safe-zone circle.
  await png(tileSvg(MARK_FULL, 512, { bleed: true, markScale: 0.56 }), 512, join(root, "public/icons/icon-maskable-512.png"));

  // ── Open Graph image ───────────────────────────────────────────────────────
  const W = 1200, H = 630, pad = 72;
  const ogLogo = outline(bold, WORDMARK, pad + 44 + 12, pad + 30, 30, -0.025);
  const h1a = outline(bold, "Find your", pad, 300, 92, -0.045);
  const h1b = outline(bold, "next ride.", pad, 398, 92, -0.045);
  const sub1 = outline(semibold, "Live bike availability and data-driven", pad, 470, 27, -0.01);
  const sub2 = outline(semibold, "cycling insights across London.", pad, 508, 27, -0.01);
  const foot = outline(semibold, "POWERED BY TFL OPEN DATA  ·  INDEPENDENT PROJECT", pad, H - pad + 6, 15, 0.08);

  const panel = { x: 640, y: 56, w: 504, h: 518 };
  const ar = aspectRatio(LONDON_NETWORK_BOUNDS);
  // Zoom past the panel edges so the network fills it; the panel clips the overflow.
  const mapW = panel.w * 1.22;
  const mapH = mapW / ar;
  const mapX = panel.x + (panel.w - mapW) / 2;
  const mapY = panel.y + (panel.h - mapH) / 2;
  const toXY = (lat: number, lon: number) => {
    const [x, y] = project(lat, lon, LONDON_NETWORK_BOUNDS, mapW, mapH);
    return [mapX + x, mapY + y] as [number, number];
  };
  const stations = await stationLocations();
  const river = smoothPath(THAMES_WAYPOINTS.map(([la, lo]) => toXY(la, lo)));
  const dots = stations.map(([la, lo]) => {
    const [x, y] = toXY(la, lo);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3"/>`;
  }).join("");

  const og = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${BRAND_COLORS.canvas}"/>
  ${markGroup(MARK_FULL, MARK_TONES.brand, `translate(${pad} ${pad - 8}) scale(${44 / 32})`)}
  <path d="${ogLogo.d}" fill="${BRAND_COLORS.ink}"/>
  <path d="${h1a.d}" fill="${BRAND_COLORS.ink}"/>
  <path d="${h1b.d}" fill="${BRAND_COLORS.forest}"/>
  <path d="${sub1.d}" fill="#4A5249"/><path d="${sub2.d}" fill="#4A5249"/>
  <circle cx="${pad + 5}" cy="${H - pad + 1}" r="5" fill="${BRAND_COLORS.green}"/>
  <path d="${foot.d}" fill="#4A5249" transform="translate(20 0)"/>
  <defs><clipPath id="panel"><rect x="${panel.x}" y="${panel.y}" width="${panel.w}" height="${panel.h}" rx="20"/></clipPath></defs>
  <rect x="${panel.x}" y="${panel.y}" width="${panel.w}" height="${panel.h}" rx="20" fill="${BRAND_COLORS.forest}"/>
  <g clip-path="url(#panel)">
    <path d="${river}" fill="none" stroke="#1E5442" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
    <g fill="${BRAND_COLORS.lime}" fill-opacity="0.82">${dots}</g>
  </g>
</svg>`;
  const ogPng = await sharp(Buffer.from(og)).png({ compressionLevel: 9 }).toBuffer();
  const alt = "CyclePulse: Find your next ride. Live bike availability and data-driven cycling insights across London.\n";
  for (const name of ["opengraph-image", "twitter-image"]) {
    await writeFile(join(root, `app/${name}.png`), ogPng);
    await writeFile(join(root, `app/${name}.alt.txt`), alt);
  }

  console.log(`✓ brand assets generated (${stations.length} station locations in OG image)`);
}

await main();
