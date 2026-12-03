import { ArrowRight02Icon } from "@hugeicons/core-free-icons";
import Link from "next/link";

import { BrandMark } from "@/components/brand/brand-logo";
import { DataSection } from "@/components/landing/data-section";
import { FeatureBento } from "@/components/landing/feature-bento";
import { Hero } from "@/components/landing/hero";
import { InsightsTeaser } from "@/components/landing/insights-teaser";
import { Pipeline } from "@/components/landing/pipeline";
import { Icon } from "@/components/ui/icon";

export default function HomePage() {
  return (
    <>
      <Hero />
      <FeatureBento />
      <InsightsTeaser />
      <Pipeline />
      <DataSection />
      <section aria-labelledby="cta-title" className="pb-[var(--cp-section)]">
        <div className="container-page">
          <div className="relative overflow-hidden rounded-3xl bg-forest px-6 py-14 text-canvas sm:px-12 sm:py-16">
            <BrandMark
              size={420}
              tone="inverted"
              decorative
              className="pointer-events-none absolute -right-24 -bottom-32 opacity-[0.07] sm:-right-10"
            />
            <div className="relative max-w-xl">
              <h2 id="cta-title" className="text-h1 text-canvas">
                Ready when you are.
              </h2>
              <p className="mt-4 text-lead text-canvas/75">
                Open the live map, pick a station and go. No account, no tracking, no ads.
              </p>
              <Link
                href="/explore"
                className="mt-8 inline-flex h-12 items-center gap-2 rounded-xl bg-lime px-5 text-[0.9375rem] font-semibold text-forest shadow-md transition-transform hover:-translate-y-px active:translate-y-0"
              >
                Explore London
                <Icon icon={ArrowRight02Icon} />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
