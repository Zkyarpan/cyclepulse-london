import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Explore",
  description: "Live map of London cycle hire docking stations, with bike and dock availability from TfL.",
};

/**
 * Placeholder for milestone 4 (map-first Explore experience). The shell,
 * navigation, search and live data layer are in place; the map is not yet.
 */
export default function ExplorePage() {
  return (
    <div className="grid min-h-[calc(100dvh-var(--cp-tabbar-h))] place-items-center px-6 py-16 md:min-h-dvh">
      <EmptyState
        eyebrow="In development · Milestone 4"
        title="The live map is on its way"
        actions={
          <Button asChild size="lg" className="h-11 rounded-xl px-4">
            <Link href="/">Back to home</Link>
          </Button>
        }
      >
        <p>
          The map-first Explore experience is the next milestone. Until then, use search to look up any station’s live
          availability, or preview the live network on the home page.
        </p>
      </EmptyState>
    </div>
  );
}
