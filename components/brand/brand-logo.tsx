import { cn } from "@/lib/utils";
import {
  MARK_FULL,
  MARK_MICRO,
  MARK_TONES,
  MARK_VIEWBOX,
  TILE,
  WORDMARK,
  type MarkGeometry,
  type MarkTone,
} from "@/lib/brand/geometry";

interface MarkProps {
  /** Rendered size in px. ≤ 24 automatically uses the micro optical size. */
  size?: number;
  tone?: MarkTone;
  /** Force an optical size. */
  optical?: "full" | "micro";
  /** Accessible name. Omit (with `decorative`) when adjacent text names the brand. */
  title?: string;
  decorative?: boolean;
  /** Pulse draw-on animation for loading states (disabled under reduced motion). */
  animated?: boolean;
  className?: string;
}

function MarkPaths({ m, tone, animated }: { m: MarkGeometry; tone: MarkTone; animated?: boolean }) {
  const c = MARK_TONES[tone];
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={m.stroke}>
      <path d={m.c} stroke={c.c} />
      <path
        d={m.pulse}
        stroke={c.pulse}
        pathLength={40}
        className={animated ? "motion-safe:animate-pulse-draw" : undefined}
        style={animated ? { strokeDasharray: "40 40" } : undefined}
      />
      <circle cx={m.dot[0]} cy={m.dot[1]} r={m.dot[2]} fill={c.dot} stroke="none" />
    </g>
  );
}

/** The standalone CyclePulse symbol. */
export function BrandMark({
  size = 28,
  tone = "brand",
  optical,
  title = "CyclePulse",
  decorative = false,
  animated = false,
  className,
}: MarkProps) {
  const m = (optical ?? (size <= 24 ? "micro" : "full")) === "micro" ? MARK_MICRO : MARK_FULL;
  return (
    <svg
      viewBox={MARK_VIEWBOX}
      width={size}
      height={size}
      className={cn("shrink-0", className)}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : title}
    >
      <MarkPaths m={m} tone={tone} animated={animated} />
    </svg>
  );
}

/** App-icon tile: forest square with the inverted mark. */
export function BrandTile({ size = 32, className, title = "CyclePulse", decorative = false }: Omit<MarkProps, "tone">) {
  const m = size <= 24 ? MARK_MICRO : MARK_FULL;
  const scale = size <= 24 ? 0.86 : TILE.markScale;
  return (
    <svg
      viewBox={MARK_VIEWBOX}
      width={size}
      height={size}
      className={cn("shrink-0", className)}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : title}
    >
      <rect width="32" height="32" rx={TILE.radius} fill={TILE.fill} />
      <g transform={`translate(16 16) scale(${scale}) translate(-16 -16)`}>
        <MarkPaths m={m} tone="inverted" />
      </g>
    </svg>
  );
}

interface LogoProps {
  /** `full` = mark + wordmark (landing, footer). `compact` = mark only (nav rail, mobile). */
  variant?: "full" | "compact";
  tone?: MarkTone;
  /** Mark height in px; the wordmark scales with it. */
  size?: number;
  className?: string;
}

/**
 * Reusable brand lockup. The wordmark is live Manrope text (crisp, accessible,
 * selectable); static SVG files with outlined text live in /public/brand.
 */
export function BrandLogo({ variant = "full", tone = "brand", size = 28, className }: LogoProps) {
  if (variant === "compact") {
    return <BrandMark size={size} tone={tone} className={className} />;
  }
  const textColor = tone === "inverted" ? "text-canvas" : tone === "mono" ? "text-current" : "text-ink";
  return (
    <span className={cn("inline-flex items-center", className)} style={{ gap: size * 0.3 }}>
      <BrandMark size={size} tone={tone} decorative />
      <span
        className={cn("font-sans font-bold leading-none", textColor)}
        style={{ fontSize: size * 0.69, letterSpacing: "-0.03em" }}
      >
        {WORDMARK}
      </span>
    </span>
  );
}

/** Animated brand loader for route-level loading states. */
export function BrandLoader({ label = "Loading", className }: { label?: string; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={cn("flex flex-col items-center gap-3", className)}>
      <BrandMark size={44} animated decorative />
      <span className="eyebrow text-muted-foreground">{label}</span>
    </div>
  );
}
