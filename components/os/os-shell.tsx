"use client";

import { ComputerIcon, Moon02Icon, MoreHorizontalIcon, Search01Icon, SidebarLeft01Icon, Sun03Icon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore, type ReactNode } from "react";

import { AgentProvider } from "@/components/agent/agent-provider";
import { BrandLogo, BrandMark } from "@/components/brand/brand-logo";
import { useCommandPalette } from "@/components/command/command-palette";
import { useShortcutLabel } from "@/components/command/search-trigger";
import { Icon } from "@/components/ui/icon";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { setThemePreference, useThemePreference } from "@/lib/theme/theme";
import { cn } from "@/lib/utils";

import { isActive, MOBILE_TABS, NAV } from "./nav";
import { ThemeControl } from "./theme-control";

const RAIL_KEY = "cp-rail-expanded";
const RAIL_EVENT = "cp-rail-change";

function useRailExpanded(): [boolean, (v: boolean) => void] {
  const expanded = useSyncExternalStore(
    (cb) => {
      window.addEventListener(RAIL_EVENT, cb);
      return () => window.removeEventListener(RAIL_EVENT, cb);
    },
    () => {
      try {
        return localStorage.getItem(RAIL_KEY) === "1";
      } catch {
        return false;
      }
    },
    () => false,
  );
  const set = (v: boolean) => {
    try {
      localStorage.setItem(RAIL_KEY, v ? "1" : "0");
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(RAIL_EVENT));
  };
  return [expanded, set];
}

/**
 * CyclePulse OS chrome. Desktop: an expandable navigation rail beside a
 * full-viewport workspace. Mobile: full-screen workspaces with a bottom tab bar
 * and a "More" sheet. The agent session lives here so it survives navigation.
 */
export function OsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [expanded, setExpanded] = useRailExpanded();
  const { open } = useCommandPalette();
  const shortcut = useShortcutLabel();
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <AgentProvider>
      <div className="flex min-h-dvh w-full">
        {/* Desktop rail */}
        <nav
          aria-label="Workspaces"
          className={cn(
            "pt-safe sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-n-200 bg-n-0 transition-[width] duration-200 ease-out md:flex",
            expanded ? "w-60" : "w-[var(--cp-rail-w)]",
          )}
        >
          <div className={cn("flex h-16 items-center", expanded ? "justify-between px-4" : "justify-center")}>
            <Link href="/" aria-label="CyclePulse Agent" className="rounded-lg p-1">
              {expanded ? <BrandLogo size={26} /> : <BrandMark size={30} decorative />}
            </Link>
            {expanded && (
              <button type="button" onClick={() => setExpanded(false)} className="grid size-8 place-items-center rounded-lg text-n-500 hover:bg-n-100 hover:text-ink">
                <Icon icon={SidebarLeft01Icon} className="size-[18px]" label="Collapse navigation" />
              </button>
            )}
          </div>

          <div className={cn("px-3", !expanded && "px-2")}>
            <RailButton expanded={expanded} label="Search" hint={shortcut} icon={Search01Icon} onClick={open} />
          </div>

          <ul className={cn("mt-2 flex flex-col gap-0.5", expanded ? "px-3" : "px-2")}>
            {NAV.map((item) => {
              const active = isActive(pathname, item.href);
              const link = (
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex items-center rounded-xl text-ui font-semibold transition-colors",
                    expanded ? "h-10 gap-3 px-3" : "h-11 justify-center",
                    active ? "bg-forest text-on-accent" : "text-n-600 hover:bg-n-100 hover:text-ink",
                  )}
                >
                  <Icon icon={item.icon} className={cn("size-5", active && "text-lime")} />
                  <span className={expanded ? "truncate" : "sr-only"}>{item.label}</span>
                </Link>
              );
              return (
                <li key={item.href}>
                  {expanded ? (
                    link
                  ) : (
                    <Tooltip>
                      <TooltipTrigger asChild>{link}</TooltipTrigger>
                      <TooltipContent side="right">{item.label}</TooltipContent>
                    </Tooltip>
                  )}
                </li>
              );
            })}
          </ul>

          <div className={cn("mt-auto flex flex-col gap-3 pb-4", expanded ? "px-3" : "items-center px-2")}>
            {expanded ? (
              <>
                <ThemeControl />
                <p className="px-1 text-micro tracking-normal text-n-500">
                  Rules-based agent · no language model connected. Live data: TfL.
                </p>
              </>
            ) : (
              <>
                <ThemeCycleButton />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button type="button" onClick={() => setExpanded(true)} className="grid size-10 place-items-center rounded-xl text-n-500 hover:bg-n-100 hover:text-ink">
                      <Icon icon={SidebarLeft01Icon} className="size-5 -scale-x-100" label="Expand navigation" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Expand</TooltipContent>
                </Tooltip>
              </>
            )}
          </div>
        </nav>

        <main id="main" className="min-w-0 flex-1 pb-[calc(var(--cp-tabbar-h)+var(--cp-safe-bottom))] md:pb-0">
          {children}
        </main>

        {/* Mobile tab bar */}
        <nav aria-label="Workspaces" className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-n-200 bg-n-0/95 backdrop-blur-md md:hidden">
          <ul className="grid h-[var(--cp-tabbar-h)] grid-cols-5">
            {NAV.filter((n) => MOBILE_TABS.includes(n.href)).map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn("relative flex h-full flex-col items-center justify-center gap-1 text-[11px] font-semibold active:scale-95", active ? "text-forest" : "text-n-600")}
                  >
                    {active && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-forest" aria-hidden />}
                    <Icon icon={item.icon} className="size-[22px]" strokeWidth={active ? 2 : 1.75} />
                    {item.short ?? item.label}
                  </Link>
                </li>
              );
            })}
            <li>
              <button
                type="button"
                onClick={() => setMoreOpen(true)}
                aria-expanded={moreOpen}
                className={cn(
                  "flex h-full w-full flex-col items-center justify-center gap-1 text-[11px] font-semibold active:scale-95",
                  NAV.some((n) => !MOBILE_TABS.includes(n.href) && isActive(pathname, n.href)) ? "text-forest" : "text-n-600",
                )}
              >
                <Icon icon={MoreHorizontalIcon} className="size-[22px]" />
                More
              </button>
            </li>
          </ul>
        </nav>

        <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
          <SheetContent side="bottom" className="pb-safe rounded-t-2xl border-n-200 bg-n-0">
            <SheetHeader className="pb-0">
              <SheetTitle className="text-ink">More</SheetTitle>
              <SheetDescription>Other workspaces, search and appearance.</SheetDescription>
            </SheetHeader>
            <ul className="grid gap-1 px-3">
              {NAV.filter((n) => !MOBILE_TABS.includes(n.href)).map((item) => (
                <li key={item.href}>
                  <Link href={item.href} onClick={() => setMoreOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-n-100">
                    <Icon icon={item.icon} className="size-5 text-n-600" />
                    <span className="flex flex-col">
                      <span className="text-ui font-semibold text-ink">{item.label}</span>
                      <span className="text-caption text-n-500">{item.description}</span>
                    </span>
                  </Link>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    open();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-n-100"
                >
                  <Icon icon={Search01Icon} className="size-5 text-n-600" />
                  <span className="text-ui font-semibold text-ink">Search stations</span>
                </button>
              </li>
            </ul>
            <div className="px-6 pb-6">
              <p className="eyebrow mb-2 text-n-500">Appearance</p>
              <ThemeControl />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </AgentProvider>
  );
}

function RailButton({ expanded, label, hint, icon, onClick }: { expanded: boolean; label: string; hint?: string; icon: typeof Search01Icon; onClick: () => void }) {
  const button = (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center rounded-xl border border-n-200 text-ui font-medium text-n-600 transition-colors hover:border-n-300 hover:text-ink",
        expanded ? "h-10 gap-3 px-3" : "h-11 justify-center",
      )}
    >
      <Icon icon={icon} className="size-[18px]" />
      <span className={expanded ? "flex-1 text-left" : "sr-only"}>{label}</span>
      {expanded && hint && <kbd className="num rounded-md bg-n-100 px-1.5 py-0.5 text-micro tracking-normal text-n-500">{hint}</kbd>}
    </button>
  );
  if (expanded) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent side="right">
        {label} {hint && <span className="num ml-1 opacity-70">{hint}</span>}
      </TooltipContent>
    </Tooltip>
  );
}

const NEXT = { light: "dark", dark: "system", system: "light" } as const;
const THEME_ICON = { light: Sun03Icon, dark: Moon02Icon, system: ComputerIcon } as const;

function ThemeCycleButton() {
  const pref = useThemePreference();
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={() => setThemePreference(NEXT[pref])}
          className="grid size-10 place-items-center rounded-xl text-n-600 hover:bg-n-100 hover:text-ink"
        >
          <Icon icon={THEME_ICON[pref]} className="size-5" label={`Appearance: ${pref}. Switch to ${NEXT[pref]}`} />
        </button>
      </TooltipTrigger>
      <TooltipContent side="right">Appearance: {pref[0].toUpperCase() + pref.slice(1)}</TooltipContent>
    </Tooltip>
  );
}
