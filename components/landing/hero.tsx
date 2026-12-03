import { ArrowRight02Icon, Location01Icon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import { Suspense } from "react";

import { HeroSearchHint } from "@/components/landing/hero-search-hint";
import { LivePreview, LivePreviewSkeleton, LiveStats, LiveStatsSkeleton } from "@/components/landing/live-sections";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      {/* Quiet spatial backdrop: a faint street grid that fades out. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 [background-image:linear-gradient(var(--cp-n-150)_1px,transparent_1px),linear-gradient(90deg,var(--cp-n-150)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_70%_60%_at_70%_20%,black,transparent_75%)] opacity-60"
      />
      <div className="container-page grid gap-12 pt-12 pb-10 sm:pt-16 lg:grid-cols-12 lg:gap-10 lg:pt-24 lg:pb-14">
        <div className="flex flex-col lg:col-span-5 lg:pt-6">
          <p className="eyebrow inline-flex w-fit items-center gap-2 rounded-full bg-n-0 py-1 pr-3 pl-2 text-n-600 shadow-sm">
            <span className="relative flex size-2" aria-hidden>
              <span className="absolute inset-0 rounded-full bg-green motion-safe:animate-live-ping" />
              <span className="relative size-2 rounded-full bg-green" />
            </span>
            Live across London
          </p>

          <h1 id="hero-title" className="mt-6 text-display text-ink">
            Find your <span className="text-forest">next ride.</span>
          </h1>
          <p className="mt-5 max-w-md text-lead text-n-600">
            Live bicycle availability and data-driven cycling insights across London.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="h-12 rounded-xl px-5 text-[0.9375rem] font-semibold shadow-md">
              <Link href="/explore">
                Explore London
                <Icon icon={ArrowRight02Icon} data-icon="inline-end" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="h-12 rounded-xl border-n-200 bg-n-0 px-5 text-[0.9375rem] font-semibold">
              <Link href="/explore?locate=1">
                <Icon icon={Location01Icon} data-icon="inline-start" />
                Use my location
              </Link>
            </Button>
          </div>
          <HeroSearchHint />
          <p className="mt-6 max-w-md text-caption text-n-500">
            Your location is only used in your browser to sort nearby stations. It is never stored.
          </p>
        </div>

        <div className="lg:col-span-7">
          <Suspense fallback={<LivePreviewSkeleton />}>
            <LivePreview />
          </Suspense>
        </div>

        <div className="lg:col-span-12">
          <Suspense fallback={<LiveStatsSkeleton />}>
            <LiveStats />
          </Suspense>
        </div>
      </div>
    </section>
  );
}
