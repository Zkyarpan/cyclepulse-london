import type { ReactNode } from "react";

import { DataCredits } from "@/components/os/data-credits";
import { cn } from "@/lib/utils";

/** Standard frame for non-conversational workspaces: compact header, full-width content. */
export function PageFrame({ title, description, actions, children, className }: { title: string; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className="min-h-[calc(100dvh-var(--cp-tabbar-h)-var(--cp-safe-bottom))] md:min-h-dvh">
      <header className="pt-safe border-b border-n-200">
        <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-8">
          <div className="min-w-0">
            <h1 className="text-h3 text-ink">{title}</h1>
            {description && <p className="mt-0.5 text-caption text-n-600">{description}</p>}
          </div>
          {actions}
        </div>
      </header>
      <div className={cn("px-4 py-6 md:px-8 md:py-8", className)}>{children}</div>
      <DataCredits className="mx-4 mb-6 max-w-4xl md:mx-8" />
    </div>
  );
}
