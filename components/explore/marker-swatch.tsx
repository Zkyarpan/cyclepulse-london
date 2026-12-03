import type { CSSProperties } from "react";

import type { MarkerLevel } from "@/lib/explore/filters";
import { MARKER_TOKENS } from "@/lib/explore/map-features";
import { cn } from "@/lib/utils";

/** The map marker, as a small HTML swatch, from the same tokens the map uses. */
export function MarkerSwatch({ level, className }: { level: MarkerLevel; className?: string }) {
  const t = MARKER_TOKENS[level];
  const style: CSSProperties = {
    background: `var(${t.fill})`,
    boxShadow: `inset 0 0 0 ${level === "none" ? 2.5 : 1.5}px var(${t.stroke})`,
  };
  return <span aria-hidden className={cn("inline-block size-3 shrink-0 rounded-full", className)} style={style} />;
}
