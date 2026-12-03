import { ArrowRight02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/ui/icon";
import Link from "next/link";

import { BrandLogo } from "@/components/brand/brand-logo";
import { SearchTrigger } from "@/components/command/search-trigger";
import { MobileMenu } from "@/components/site/mobile-menu";
import { Button } from "@/components/ui/button";

export const SITE_NAV = [
  { href: "/explore", label: "Explore" },
  { href: "/insights", label: "Insights" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#data", label: "Data" },
] as const;

export function SiteHeader() {
  return (
    <header className="pt-safe sticky top-0 z-40 border-b border-n-200/70 bg-canvas/85 backdrop-blur-md supports-[backdrop-filter]:bg-canvas/75">
      <div className="container-page flex h-[var(--cp-nav-h)] items-center gap-6">
        <Link href="/" className="-m-1 rounded-md p-1" aria-label="CyclePulse home">
          <BrandLogo size={26} />
        </Link>

        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {SITE_NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="rounded-md px-2.5 py-1.5 text-ui font-medium text-n-600 transition-colors hover:bg-n-100 hover:text-ink"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <SearchTrigger className="hidden w-60 lg:inline-flex" />
          <SearchTrigger variant="icon" className="lg:hidden" />
          <Button asChild size="lg" className="hidden h-9 rounded-lg px-3.5 sm:inline-flex">
            <Link href="/explore">
              Open map
              <Icon icon={ArrowRight02Icon} data-icon="inline-end" />
            </Link>
          </Button>
          <MobileMenu items={SITE_NAV} />
        </div>
      </div>
    </header>
  );
}
