import {
  Activity01Icon,
  AiChat02Icon,
  Analytics01Icon,
  Bookmark02Icon,
  MapsIcon,
  Route01Icon,
  Settings02Icon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";

export interface NavItem {
  href: string;
  label: string;
  /** Shorter label for the mobile tab bar. */
  short?: string;
  icon: IconSvgElement;
  description: string;
}

export const NAV: NavItem[] = [
  { href: "/", label: "Agent", icon: AiChat02Icon, description: "Ask for bikes, docks and journeys" },
  { href: "/explore", label: "Explore", icon: MapsIcon, description: "Live map of every station" },
  { href: "/journey", label: "Journey planner", short: "Journey", icon: Route01Icon, description: "Pickup and return, with backups" },
  { href: "/commutes", label: "Saved commutes", short: "Commutes", icon: Bookmark02Icon, description: "Journeys saved in this browser" },
  { href: "/intelligence", label: "Intelligence", icon: Analytics01Icon, description: "Live status, data and methodology" },
  { href: "/activity", label: "System activity", short: "Activity", icon: Activity01Icon, description: "Every tool call the agent made" },
  { href: "/settings", label: "Settings", icon: Settings02Icon, description: "Appearance and preferences" },
];

/** Items in the mobile tab bar; the rest live under "More". */
export const MOBILE_TABS = ["/", "/explore", "/journey", "/intelligence"];

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
