"use client";

import { useSyncExternalStore } from "react";
import { z } from "zod";

import type { Commute, Preferences } from "@/lib/agent/types";
import { DEFAULT_WEIGHTS } from "@/lib/recommend/engine";

/**
 * Local-only user data: preferences and saved commutes. Stored in this browser's
 * localStorage, validated on read, never sent to a server. Commute places may
 * include a device location only when the user explicitly saves it.
 */
const KEYS = { prefs: "cp-prefs", commutes: "cp-commutes" } as const;
const CHANGE = "cp-storage-change";

const weightsSchema = z.object({
  availability: z.number().min(0).max(1),
  proximity: z.number().min(0).max(1),
  backups: z.number().min(0).max(1),
  freshness: z.number().min(0).max(1),
});
const prefsSchema = z.object({ ebike: z.boolean(), radiusM: z.number().int().min(300).max(2000), weights: weightsSchema });
const placeSchema = z.object({
  label: z.string().min(1).max(120),
  lat: z.number().min(51).max(52),
  lon: z.number().min(-1).max(1),
  // Never "device": a commute must not persist the rider's location.
  source: z.enum(["tfl-place", "bikepoint", "saved"]),
  accuracy: z.number().optional(),
});
const commutesSchema = z.array(z.object({ id: z.string().min(1).max(40), name: z.string().min(1).max(60), from: placeSchema, to: placeSchema })).max(10);

export const DEFAULT_PREFERENCES: Preferences = { ebike: false, radiusM: 800, weights: DEFAULT_WEIGHTS };

function read<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the change is not kept.
  }
  cache.delete(key);
  window.dispatchEvent(new Event(CHANGE));
}

// useSyncExternalStore needs referentially stable snapshots.
const cache = new Map<string, { raw: string | null; value: unknown }>();
function snapshot<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    // ignore
  }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T;
  const value = read(key, schema, fallback);
  cache.set(key, { raw, value });
  return value;
}

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || Object.values(KEYS).includes(e.key as (typeof KEYS)[keyof typeof KEYS])) cb();
  };
  window.addEventListener(CHANGE, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE, cb);
    window.removeEventListener("storage", onStorage);
  };
}

export const getPreferences = () => snapshot(KEYS.prefs, prefsSchema, DEFAULT_PREFERENCES);
export const setPreferences = (p: Preferences) => write(KEYS.prefs, prefsSchema.parse(p));
export const getCommutes = (): Commute[] => snapshot(KEYS.commutes, commutesSchema, [] as Commute[]);

export function saveCommute(c: Omit<Commute, "id">): Commute {
  const commute = { ...c, id: `c-${Date.now().toString(36)}` };
  write(KEYS.commutes, commutesSchema.parse([commute, ...getCommutes()].slice(0, 10)));
  return commute;
}
export const deleteCommute = (id: string) => write(KEYS.commutes, getCommutes().filter((c) => c.id !== id));
export const clearLocalData = () => {
  for (const key of Object.values(KEYS)) {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
  cache.clear();
  window.dispatchEvent(new Event(CHANGE));
};

const EMPTY: Commute[] = [];
export const usePreferences = () => useSyncExternalStore(subscribe, getPreferences, () => DEFAULT_PREFERENCES);
export const useCommutes = () => useSyncExternalStore(subscribe, getCommutes, () => EMPTY);
