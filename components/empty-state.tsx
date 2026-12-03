import type { ReactNode } from "react";

import { BrandMark } from "@/components/brand/brand-logo";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
  /** Use the animated mark (loading-like states). */
  animated?: boolean;
  visual?: ReactNode;
  className?: string;
}

/** Branded empty / error / not-yet-available state. */
export function EmptyState({ eyebrow, title, children, actions, animated, visual, className }: EmptyStateProps) {
  return (
    <div className={cn("mx-auto flex max-w-md flex-col items-center text-center", className)}>
      {visual ?? (
        <span className="grid size-16 place-items-center rounded-2xl bg-n-0 shadow-md">
          <BrandMark size={36} animated={animated} decorative />
        </span>
      )}
      {eyebrow && <p className="eyebrow mt-6 text-n-500">{eyebrow}</p>}
      <h1 className={cn("text-h2 text-ink", eyebrow ? "mt-2" : "mt-6")}>{title}</h1>
      {children && <div className="mt-3 text-body text-n-600">{children}</div>}
      {actions && <div className="mt-7 flex flex-wrap justify-center gap-3">{actions}</div>}
    </div>
  );
}
