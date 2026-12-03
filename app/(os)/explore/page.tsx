import type { Metadata } from "next";
import { Suspense } from "react";

import { BrandLoader } from "@/components/brand/brand-logo";
import { Explorer } from "@/components/explore/explorer";

export const metadata: Metadata = {
  title: "Explore",
  description:
    "Live map of London cycle hire docking stations: bikes, e-bikes and free docks from TfL, refreshed every minute, with straight-line distances from you.",
};

/**
 * The page shell is prerendered. The explorer reads the URL (station, mode,
 * filters) and fetches live data in the browser, so it renders client-side
 * inside this Suspense boundary; the fallback mirrors its layout.
 */
export default function ExplorePage() {
  return (
    <Suspense fallback={<ExploreFallback />}>
      <Explorer />
    </Suspense>
  );
}

function ExploreFallback() {
  return (
    <div className="flex h-[calc(100dvh-var(--cp-tabbar-h)-var(--cp-safe-bottom))] flex-col md:h-dvh md:flex-row">
      <div className="border-b border-n-200 bg-n-0 md:w-[392px] md:shrink-0 md:border-r md:border-b-0 lg:w-[420px]">
        <div className="pt-safe px-4 pt-3 pb-3 md:pt-5">
          <h1 className="text-h3 text-ink md:text-[1.375rem]">Explore</h1>
          <p className="sr-only">Live bike and dock availability at every London cycle hire docking station.</p>
          <div className="mt-3 flex gap-2" aria-hidden>
            <div className="h-10 w-40 rounded-xl bg-n-100" />
            <div className="h-10 w-28 rounded-xl bg-n-100" />
          </div>
        </div>
      </div>
      <div className="grid min-h-0 flex-1 place-items-center bg-n-100">
        <BrandLoader label="Loading the live map" />
      </div>
    </div>
  );
}
