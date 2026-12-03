"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Tiny persisted UI settings (panel widths, open states). Local to this browser. */
const EVENT = "cp-ui-setting";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function useUiSetting(key: string, fallback: boolean): [boolean, (v: boolean) => void];
export function useUiSetting(key: string, fallback: number): [number, (v: number) => void];
export function useUiSetting(key: string, fallback: string): [string, (v: string) => void];
export function useUiSetting<T extends string | number | boolean>(key: string, fallback: T): [T, (v: T) => void] {
  const raw = useSyncExternalStore(subscribe, () => read(key), () => null);
  let value = fallback;
  if (raw !== null) {
    if (typeof fallback === "number") {
      const n = Number(raw);
      if (Number.isFinite(n)) value = n as T;
    } else if (typeof fallback === "boolean") value = (raw === "1") as T;
    else value = raw as T;
  }
  const set = useCallback(
    (v: T) => {
      try {
        localStorage.setItem(key, typeof v === "boolean" ? (v ? "1" : "0") : String(v));
      } catch {
        // ignore
      }
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );
  return [value, set];
}
