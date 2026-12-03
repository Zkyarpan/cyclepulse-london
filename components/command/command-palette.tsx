"use client";

import { Analytics01Icon, ArrowRight02Icon, Bicycle01Icon, Home01Icon, Location01Icon, MapsIcon, SearchRemoveIcon, SquareParkingIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/ui/icon";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { availabilityLevel, LEVEL_CLASS } from "@/lib/availability";
import { formatLondonTime } from "@/lib/format";
import type { CompactNetwork, CompactStation } from "@/lib/tfl/compact";
import { loadStations } from "@/lib/tfl/station-store";
import { cn } from "@/lib/utils";

interface PaletteContext {
  open: () => void;
}

const Ctx = createContext<PaletteContext | null>(null);

export function useCommandPalette() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCommandPalette must be used inside <CommandPaletteProvider>");
  return ctx;
}

type LoadState = { status: "idle" | "loading" } | { status: "ready"; data: CompactNetwork } | { status: "error" };

const MAX_RESULTS = 40;

function normalise(s: string) {
  return s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Prefix matches on name words rank above substring matches; area matches last. */
export function searchStations(stations: CompactStation[], query: string): CompactStation[] {
  const q = normalise(query.trim());
  if (q.length < 2) return [];
  const scored: { s: CompactStation; score: number }[] = [];
  for (const s of stations) {
    const name = normalise(s.name);
    const area = normalise(s.area);
    let score = -1;
    if (name.startsWith(q)) score = 0;
    else if (name.split(/[\s,'-]+/).some((w) => w.startsWith(q))) score = 1;
    else if (name.includes(q)) score = 2;
    else if (area.startsWith(q)) score = 3;
    else if (area.includes(q)) score = 4;
    if (score >= 0) scored.push({ s, score });
  }
  scored.sort((a, b) => a.score - b.score || a.s.name.localeCompare(b.s.name));
  return scored.slice(0, MAX_RESULTS).map((x) => x.s);
}

export function CommandPaletteProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  const openRef = useRef(false);
  useEffect(() => {
    openRef.current = isOpen;
  }, [isOpen]);
  const [query, setQuery] = useState("");
  const [load, setLoad] = useState<LoadState>({ status: "idle" });
  const router = useRouter();
  // Mirrors load.status for event handlers, so loading starts on the user's action, not in an effect.
  const statusRef = useRef<LoadState["status"]>("idle");

  const ensureStations = useCallback(async () => {
    if (statusRef.current === "loading" || statusRef.current === "ready") return;
    statusRef.current = "loading";
    setLoad({ status: "loading" });
    try {
      const data = await loadStations();
      statusRef.current = "ready";
      setLoad({ status: "ready", data });
    } catch {
      statusRef.current = "error";
      setLoad({ status: "error" });
    }
  }, []);

  const setPaletteOpen = useCallback(
    (next: boolean) => {
      setOpen(next);
      if (next) void ensureStations();
      else setQuery("");
    },
    [ensureStations],
  );

  const open = useCallback(() => setPaletteOpen(true), [setPaletteOpen]);

  // ⌘K / Ctrl+K anywhere; "/" when not typing in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = !!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setPaletteOpen(!openRef.current);
      } else if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setPaletteOpen]);

  const go = useCallback(
    (href: string) => {
      setPaletteOpen(false);
      router.push(href);
    },
    [router, setPaletteOpen],
  );

  const results = useMemo(
    () => (load.status === "ready" ? searchStations(load.data.stations, query) : []),
    [load, query],
  );
  const searching = query.trim().length >= 2;

  return (
    <Ctx.Provider value={{ open }}>
      {children}
      <CommandDialog
        open={isOpen}
        onOpenChange={setPaletteOpen}
        title="Search CyclePulse"
        description="Search docking stations or jump to a page"
        className="top-[max(0.75rem,env(safe-area-inset-top))] sm:top-[16vh] sm:max-w-xl shadow-lg"
      >
        <Command shouldFilter={false} loop>
        <CommandInput
          value={query}
          onValueChange={setQuery}
          placeholder="Search stations, e.g. Waterloo or Hyde Park"
          aria-label="Search stations and pages"
        />
        <CommandList className="max-h-[min(26rem,60dvh)]">
          <CommandEmpty>
            <div className="flex flex-col items-center gap-2 py-4 text-muted-foreground">
              <Icon icon={SearchRemoveIcon} className="size-5" />
              <span>No stations match “{query.trim()}”.</span>
            </div>
          </CommandEmpty>

          {searching && (
            <CommandGroup
              heading={
                load.status === "ready" ? (
                  <span className="flex justify-between">
                    <span>Stations</span>
                    <span className="num normal-case tracking-normal">Live · {formatLondonTime(load.data.fetchedAt)}</span>
                  </span>
                ) : (
                  "Stations"
                )
              }
            >
              {load.status === "loading" && <CommandItem disabled value="__loading">Loading live stations…</CommandItem>}
              {load.status === "error" && (
                <CommandItem value="__error" onSelect={() => void ensureStations()}>
                  Live stations couldn’t load. Select to retry.
                </CommandItem>
              )}
              {results.map((s) => (
                <StationItem key={s.id} station={s} onSelect={() => go(`/explore?station=${encodeURIComponent(s.id)}`)} />
              ))}
            </CommandGroup>
          )}

          {!searching && (
            <>
              <CommandGroup heading="Find nearby">
                <CommandItem value="find bikes near me" onSelect={() => go("/explore?mode=bikes&locate=1")}>
                  <Icon icon={Bicycle01Icon} />
                  Find a bike near me
                  <CommandShortcut>
                    <Icon icon={Location01Icon} className="size-3.5" />
                  </CommandShortcut>
                </CommandItem>
                <CommandItem value="find free dock near me" onSelect={() => go("/explore?mode=docks&locate=1")}>
                  <Icon icon={SquareParkingIcon} />
                  Find a free dock near me
                  <CommandShortcut>
                    <Icon icon={Location01Icon} className="size-3.5" />
                  </CommandShortcut>
                </CommandItem>
              </CommandGroup>
              <CommandSeparator />
              <CommandGroup heading="Go to">
                <CommandItem value="explore map" onSelect={() => go("/explore")}>
                  <Icon icon={MapsIcon} />
                  Explore the live map
                </CommandItem>
                <CommandItem value="insights analytics" onSelect={() => go("/insights")}>
                  <Icon icon={Analytics01Icon} />
                  Insights
                </CommandItem>
                <CommandItem value="home" onSelect={() => go("/")}>
                  <Icon icon={Home01Icon} />
                  Home
                </CommandItem>
              </CommandGroup>
            </>
          )}
        </CommandList>
        <div className="flex items-center justify-between border-t px-3 py-2 text-caption text-n-500">
          <span>Type 2+ letters to search every docking station</span>
          <span className="hidden items-center gap-1 sm:inline-flex">
            <kbd className="num rounded border bg-n-50 px-1">↵</kbd> open
          </span>
        </div>
        </Command>
      </CommandDialog>
    </Ctx.Provider>
  );
}

function StationItem({ station: s, onSelect }: { station: CompactStation; onSelect: () => void }) {
  const level = s.operational ? availabilityLevel(s.bikes) : null;
  const docks = s.operational ? availabilityLevel(s.emptyDocks) : null;
  return (
    <CommandItem value={s.id} onSelect={onSelect} className="gap-3">
      <span
        className={cn("size-2 shrink-0 rounded-full", level ? LEVEL_CLASS[level].dot : "bg-offline")}
        aria-hidden
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-ink">{s.name}</span>
        <span className="block truncate text-caption text-n-500">{s.area || "London"}</span>
      </span>
      {s.operational ? (
        <span className="num flex shrink-0 gap-3 text-caption">
          <span className={cn(level && LEVEL_CLASS[level].ink)}>
            {s.bikes}
            <span className="sr-only"> bikes</span>
            <Icon icon={Bicycle01Icon} className="ml-1 inline size-3.5 align-[-2px]" />
          </span>
          <span className={cn(docks && LEVEL_CLASS[docks].ink)}>
            {s.emptyDocks}
            <span className="sr-only"> free docks</span>
            <Icon icon={SquareParkingIcon} className="ml-1 inline size-3.5 align-[-2px]" />
          </span>
        </span>
      ) : (
        <span className="text-caption text-n-500">Closed</span>
      )}
      <Icon icon={ArrowRight02Icon} className="size-3.5 text-n-400" />
    </CommandItem>
  );
}
