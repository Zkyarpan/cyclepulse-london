import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";

import { cn } from "@/lib/utils";

interface IconProps extends Omit<React.SVGProps<SVGSVGElement>, "ref" | "strokeWidth"> {
  icon: IconSvgElement;
  className?: string;
  /** Hugeicons are drawn on a 24px grid; 1.75 reads crisply at 16–20px. */
  strokeWidth?: number;
  /** Give a label only when the icon is the sole content of a control. Otherwise it's decorative. */
  label?: string;
}

/**
 * CyclePulse icon primitive (Hugeicons). Decorative (aria-hidden) by default.
 * Brand marks never come from here; see components/brand.
 */
export function Icon({ icon, className, strokeWidth = 1.75, label, ...rest }: IconProps) {
  return (
    <HugeiconsIcon
      {...rest}
      icon={icon}
      strokeWidth={strokeWidth}
      className={cn("size-4 shrink-0", className)}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
    />
  );
}
