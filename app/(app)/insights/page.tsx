import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { coverageLabel } from "@/lib/historical/data";

export const metadata: Metadata = {
  title: "Insights",
  description: "Historical availability patterns across London's cycle hire network, from a May 2022 sample.",
};

/** Placeholder for milestone 6 (analytics). The validated historical data layer is in place. */
export default function InsightsPage() {
  return (
    <div className="grid min-h-[calc(100dvh-var(--cp-tabbar-h))] place-items-center px-6 py-16 md:min-h-dvh">
      <EmptyState
        eyebrow="In development · Milestone 6"
        title="Insights are being built"
        actions={
          <Button asChild variant="outline" size="lg" className="h-11 rounded-xl px-4">
            <Link href="/#insights-title">See the hourly preview</Link>
          </Button>
        }
      >
        <p>
          Hourly, weekday and station-level patterns from the {coverageLabel()} sample are coming next. A preview of the
          hourly pattern is on the home page.
        </p>
      </EmptyState>
    </div>
  );
}
