"use client";

import { Analytics01Icon, Home01Icon, MapsIcon, Search01Icon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { BrandMark } from "@/components/brand/brand-logo";
import { useCommandPalette } from "@/components/command/command-palette";
import { useShortcutLabel } from "@/components/command/search-trigger";
import { Icon } from "@/components/ui/icon";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const NAV: { href: string; label: string; icon: IconSvgElement }[] = [
  { href: "/explore", label: "Explore", icon: MapsIcon },
  { href: "/insights", label: "Insights", icon: Analytics01Icon },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * App chrome for the product routes.
 *  ≥ md: a 72px navigation rail on the left (brand, primary nav, search, home).
 *  < md: a bottom tab bar (Home, Explore, Search, Insights) above the home indicator.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { open } = useCommandPalette();
  const shortcut = useShortcutLabel();

  return (
    <div className="flex min-h-dvh w-full">
      {/* Desktop / tablet rail */}
      <nav
        aria-label="App"
        className="pt-safe sticky top-0 hidden h-dvh w-[var(--cp-rail-w)] shrink-0 flex-col items-center gap-2 border-r border-n-200 bg-n-0 py-4 md:flex"
      >
        <Link href="/" aria-label="CyclePulse home" className="mb-4 rounded-lg p-1.5 transition-transform hover:scale-105">
          <BrandMark size={32} decorative />
        </Link>
        {NAV.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex w-14 flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition-colors",
                active ? "bg-forest text-canvas" : "text-n-600 hover:bg-n-100 hover:text-ink",
              )}
            >
              <Icon icon={item.icon} className={cn("size-5", active && "text-lime")} />
              {item.label}
            </Link>
          );
        })}
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={open}
              className="flex w-14 flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-semibold text-n-600 transition-colors hover:bg-n-100 hover:text-ink"
            >
              <Icon icon={Search01Icon} className="size-5" />
              Search
            </button>
          </TooltipTrigger>
          <TooltipContent side="right">
            Search stations <span className="num ml-1 opacity-70">{shortcut}</span>
          </TooltipContent>
        </Tooltip>
        <div className="mt-auto">
          <Link
            href="/"
            className="flex w-14 flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-semibold text-n-600 hover:bg-n-100 hover:text-ink"
          >
            <Icon icon={Home01Icon} className="size-5" />
            Home
          </Link>
        </div>
      </nav>

      <main id="main" className="min-w-0 flex-1 pb-[calc(var(--cp-tabbar-h)+var(--cp-safe-bottom))] md:pb-0">
        {children}
      </main>

      {/* Mobile tab bar */}
      <nav
        aria-label="App"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-n-200 bg-n-0/95 backdrop-blur-md md:hidden"
      >
        <ul className="grid h-[var(--cp-tabbar-h)] grid-cols-4">
          <TabLink href="/" label="Home" icon={Home01Icon} active={pathname === "/"} />
          {NAV.slice(0, 1).map((item) => (
            <TabLink key={item.href} {...item} active={isActive(pathname, item.href)} />
          ))}
          <li>
            <button
              type="button"
              onClick={open}
              className="flex h-full w-full flex-col items-center justify-center gap-1 text-[11px] font-semibold text-n-600 active:scale-95"
            >
              <Icon icon={Search01Icon} className="size-[22px]" />
              Search
            </button>
          </li>
          {NAV.slice(1).map((item) => (
            <TabLink key={item.href} {...item} active={isActive(pathname, item.href)} />
          ))}
        </ul>
      </nav>
    </div>
  );
}

function TabLink({ href, label, icon, active }: { href: string; label: string; icon: IconSvgElement; active: boolean }) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex h-full flex-col items-center justify-center gap-1 text-[11px] font-semibold active:scale-95",
          active ? "text-forest" : "text-n-600",
        )}
      >
        {active && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-forest" aria-hidden />}
        <Icon icon={icon} className="size-[22px]" strokeWidth={active ? 2 : 1.75} />
        {label}
      </Link>
    </li>
  );
}
