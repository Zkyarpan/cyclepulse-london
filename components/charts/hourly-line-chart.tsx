"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { formatDecimal, formatInt } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface HourlyDatum {
  hour: number;
  /** null = hour not covered by the sample (rendered as a gap, never as zero). */
  value: number | null;
  sampleCount: number | null;
}

interface Props {
  data: HourlyDatum[];
  /** Accessible description of what the line measures. */
  label: string;
  unit: string;
  yDomain: [number, number];
  yTicks: number[];
  decimals?: number;
  className?: string;
}

const W = 640;
const H = 260;
const M_TOP = 16;
const M_RIGHT = 12;

const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;

/**
 * Single-series hourly line chart: 2px line, light area, recessive grid,
 * crosshair + tooltip on hover/focus, arrow-key navigation, table alternative.
 */
export function HourlyLineChart({ data, label, unit, yDomain, yTicks, decimals = 2, className }: Props) {
  const id = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const [active, setActive] = useState<number | null>(null);
  // Rendered width, so axis text keeps a constant on-screen size as the SVG scales.
  const [renderedW, setRenderedW] = useState<number | null>(null);
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setRenderedW(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const fontSize = 11 * (renderedW ? Math.max(1, W / renderedW) : 1);
  const narrow = renderedW !== null && renderedW < 420;
  // Margins grow with the label size so ticks never clip.
  const M = { top: M_TOP, right: M_RIGHT, left: Math.ceil(10 + fontSize * 2.7), bottom: Math.ceil(12 + fontSize * 1.6) };
  const IW = W - M.left - M.right;
  const IH = H - M.top - M.bottom;

  const x = (h: number) => M.left + (h / 23) * IW;
  const y = (v: number) => M.top + (1 - (v - yDomain[0]) / (yDomain[1] - yDomain[0])) * IH;

  // Break the line at uncovered hours.
  const { line, area } = useMemo(() => {
    let l = "";
    let a = "";
    let run: HourlyDatum[] = [];
    const flush = () => {
      if (run.length) {
        l += run.map((d, i) => `${i ? "L" : "M"}${x(d.hour).toFixed(1)} ${y(d.value!).toFixed(1)}`).join("");
        a += `M${x(run[0].hour).toFixed(1)} ${M.top + IH}` + run.map((d) => `L${x(d.hour).toFixed(1)} ${y(d.value!).toFixed(1)}`).join("") + `L${x(run[run.length - 1].hour).toFixed(1)} ${M.top + IH}Z`;
      }
      run = [];
    };
    for (const d of data) {
      if (d.value === null) flush();
      else run.push(d);
    }
    flush();
    return { line: l, area: a };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, yDomain, fontSize]);

  const hourFromPointer = (e: PointerEvent<SVGSVGElement>) => {
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    return Math.max(0, Math.min(23, Math.round(((p.x - M.left) / IW) * 23)));
  };

  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      setActive((a) => {
        const cur = a ?? (e.key === "ArrowRight" ? -1 : 24);
        return Math.max(0, Math.min(23, cur + (e.key === "ArrowRight" ? 1 : -1)));
      });
    } else if (e.key === "Escape") setActive(null);
  };

  const d = active === null ? null : data[active];
  const tipLeft = d ? (x(d.hour) / W) * 100 : 0;

  return (
    <figure className={cn("relative", className)}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full touch-pan-y outline-none focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-green"
        role="img"
        aria-labelledby={`${id}-desc`}
        tabIndex={0}
        onPointerMove={(e) => setActive(hourFromPointer(e))}
        onPointerDown={(e) => setActive(hourFromPointer(e))}
        onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
      >
        <desc id={`${id}-desc`}>{label}. Use left and right arrow keys to read each hour.</desc>
        {/* Recessive grid + y ticks */}
        {yTicks.filter((_, i) => !narrow || i % 2 === 0).map((t) => (
          <g key={t}>
            <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} stroke="var(--cp-n-150)" strokeWidth={1} />
            <text x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="num fill-n-500" fontSize={fontSize}>
              {formatDecimal(t, 1)}
            </text>
          </g>
        ))}
        {(narrow ? [0, 12, 23] : [0, 6, 12, 18, 23]).map((h) => (
          <text
            key={h}
            x={x(h)}
            y={H - 8}
            textAnchor={h === 0 ? "start" : h === 23 ? "end" : "middle"}
            className="num fill-n-500"
            fontSize={fontSize}
          >
            {hh(h)}
          </text>
        ))}
        <path d={area} fill="var(--cp-forest)" opacity={0.06} />
        <path d={line} fill="none" stroke="var(--cp-forest)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {d && d.value !== null && (
          <g pointerEvents="none">
            <line x1={x(d.hour)} x2={x(d.hour)} y1={M.top} y2={M.top + IH} stroke="var(--cp-n-400)" strokeDasharray="3 3" />
            <circle cx={x(d.hour)} cy={y(d.value)} r={4.5} fill="var(--cp-forest)" stroke="var(--cp-n-0)" strokeWidth={2} />
          </g>
        )}
      </svg>

      {d && (
        <div
          className="pointer-events-none absolute top-0 z-10 w-max -translate-x-1/2 rounded-lg bg-n-0 px-3 py-2 text-caption shadow-float"
          style={{ left: `clamp(4.5rem, ${tipLeft}%, calc(100% - 4.5rem))` }}
          role="status"
        >
          <p className="num text-n-500">
            {hh(d.hour)}–{String(d.hour).padStart(2, "0")}:59 UTC
          </p>
          {d.value === null ? (
            <p className="font-medium text-ink">Not covered by the sample</p>
          ) : (
            <>
              <p className="font-semibold text-ink">
                <span className="num">{formatDecimal(d.value, decimals)}</span> {unit}
              </p>
              <p className="text-n-500">
                <span className="num">{formatInt(d.sampleCount ?? 0)}</span> snapshots
              </p>
            </>
          )}
        </div>
      )}

      <details className="mt-3 text-caption text-n-600">
        <summary className="cursor-pointer font-medium text-ink hover:underline">View as table</summary>
        <div className="mt-2 max-h-64 overflow-auto rounded-lg ring-1 ring-n-200">
          <table className="w-full text-left">
            <caption className="sr-only">{label}</caption>
            <thead className="sticky top-0 bg-n-50">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Hour (UTC)</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">{unit}</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Snapshots</th>
              </tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.hour} className="border-t border-n-150">
                  <th scope="row" className="num px-3 py-1.5 font-normal">{hh(r.hour)}</th>
                  <td className="num px-3 py-1.5 text-right">{r.value === null ? "Not covered" : formatDecimal(r.value, decimals)}</td>
                  <td className="num px-3 py-1.5 text-right">{r.sampleCount === null ? "None" : formatInt(r.sampleCount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
