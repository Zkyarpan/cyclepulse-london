"use client";

import { useState, type ReactNode } from "react";

import { ThemeControl } from "@/components/os/theme-control";
import type { ScoreWeights } from "@/lib/recommend/engine";
import { DEFAULT_WEIGHTS } from "@/lib/recommend/engine";
import { DEFAULT_PREFERENCES, clearLocalData, setPreferences, useCommutes, usePreferences } from "@/lib/prefs/storage";
import { cn } from "@/lib/utils";

const WEIGHT_LABELS: Record<keyof ScoreWeights, { label: string; hint: string }> = {
  availability: { label: "Availability", hint: "More bikes (or free docks) at the station, up to a target" },
  proximity: { label: "Proximity", hint: "Shorter straight-line distance from the place you named" },
  backups: { label: "Backups", hint: "Other usable stations within 300 m" },
  freshness: { label: "Data freshness", hint: "How recently TfL data was fetched" },
};

function Section({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-4 border-t border-n-200 py-6 first:border-t-0 first:pt-0 md:grid-cols-[16rem_minmax(0,1fr)] md:gap-8">
      <div>
        <h2 className="text-ui font-semibold text-ink">{title}</h2>
        {description && <p className="mt-1 text-caption text-n-600">{description}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export function SettingsView() {
  const prefs = usePreferences();
  const commutes = useCommutes();
  const [confirmClear, setConfirmClear] = useState(false);
  const [cleared, setCleared] = useState(false);

  const total = Object.values(prefs.weights).reduce((a, b) => a + b, 0);
  const setWeight = (key: keyof ScoreWeights, value: number) => {
    const weights = { ...prefs.weights, [key]: value };
    // The engine needs at least one positive weight; refuse the change that would zero them all.
    if (Object.values(weights).every((v) => v === 0)) return;
    setPreferences({ ...prefs, weights });
  };

  return (
    <div className="max-w-4xl">
      <Section title="Appearance" description="System follows your device. Saved in this browser.">
        <ThemeControl />
      </Section>

      <Section title="Agent" description="How requests are understood.">
        <p className="rounded-xl bg-n-50 px-3.5 py-3 text-ui text-n-700 ring-1 ring-n-150">
          <span className="font-semibold text-ink">Rules-based, no language model connected.</span> Requests are matched against fixed patterns, then answered by
          deterministic tools using live TfL data. Nothing you type is stored. Place names you ask about are sent through the CyclePulse server to TfL’s place search; nothing else leaves your browser.
        </p>
      </Section>

      <Section title="Bikes" description="Default for pickups. You can still ask for either in a request.">
        <label className="flex items-center gap-2.5 text-ui text-ink">
          <input type="checkbox" checked={prefs.ebike} onChange={(e) => setPreferences({ ...prefs, ebike: e.target.checked })} className="size-4 accent-[var(--cp-forest)]" />
          Prefer e-bikes when finding a bike
        </label>
      </Section>

      <Section title="Search radius" description="Where the agent looks first. It widens to 2 km if fewer than three stations qualify.">
        <div className="flex items-center gap-4">
          <input
            type="range"
            min={300}
            max={2000}
            step={100}
            value={prefs.radiusM}
            onChange={(e) => setPreferences({ ...prefs, radiusM: Number(e.target.value) })}
            aria-label="Initial search radius in metres"
            className="w-full max-w-sm accent-[var(--cp-forest)]"
          />
          <output className="num w-16 text-right text-ui text-ink">{prefs.radiusM} m</output>
        </div>
      </Section>

      <Section
        title="Recommendation weights"
        description="How the Journey Confidence score balances its parts. Weights are normalised to sum to 100%. The score is a heuristic ranking, not a probability."
      >
        <div className="space-y-4">
          {(Object.keys(WEIGHT_LABELS) as (keyof ScoreWeights)[]).map((key) => {
            const share = total > 0 ? Math.round((prefs.weights[key] / total) * 100) : 0;
            return (
              <div key={key}>
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor={`w-${key}`} className="text-ui font-semibold text-ink">
                    {WEIGHT_LABELS[key].label}
                  </label>
                  <span className="num text-caption text-n-600">{share}%</span>
                </div>
                <input
                  id={`w-${key}`}
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={prefs.weights[key]}
                  onChange={(e) => setWeight(key, Number(e.target.value))}
                  aria-describedby={`w-${key}-hint`}
                  className="mt-1 w-full accent-[var(--cp-forest)]"
                />
                <p id={`w-${key}-hint`} className="text-caption text-n-500">
                  {WEIGHT_LABELS[key].hint}
                </p>
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => setPreferences({ ...prefs, weights: DEFAULT_WEIGHTS })}
            disabled={(Object.keys(DEFAULT_WEIGHTS) as (keyof ScoreWeights)[]).every((k) => prefs.weights[k] === DEFAULT_WEIGHTS[k])}
            className="rounded-lg px-3 py-2 text-caption font-semibold text-ink ring-1 ring-n-200 hover:bg-n-100 disabled:opacity-40"
          >
            Reset to defaults
          </button>
        </div>
      </Section>

      <Section title="Location" description="Used only when you ask for something near you.">
        <p className="text-ui text-n-700">
          Your position is read once per request through the browser’s permission prompt, used on this device to rank stations, and not stored or sent to
          CyclePulse. There is no background tracking. You can revoke the permission in your browser’s site settings.
        </p>
      </Section>

      <Section title="Data on this device" description="Preferences, saved commutes, theme and panel layout, kept in localStorage.">
        <p className="text-ui text-n-700">
          {commutes.length} saved commute{commutes.length === 1 ? "" : "s"}; preferences {JSON.stringify(prefs) === JSON.stringify(DEFAULT_PREFERENCES) ? "at defaults" : "customised"}.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {confirmClear ? (
            <>
              <button
                type="button"
                onClick={() => {
                  clearLocalData();
                  setConfirmClear(false);
                  setCleared(true);
                }}
                className="h-10 rounded-xl bg-out-wash px-3.5 text-ui font-semibold text-out-ink"
              >
                Delete preferences and commutes
              </button>
              <button type="button" onClick={() => setConfirmClear(false)} className="h-10 rounded-xl px-3.5 text-ui font-semibold text-n-600 hover:bg-n-100">
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setConfirmClear(true);
                setCleared(false);
              }}
              className={cn("h-10 rounded-xl px-3.5 text-ui font-semibold text-ink ring-1 ring-n-200 hover:bg-n-100")}
            >
              Clear local data
            </button>
          )}
          <p role="status" className="text-caption text-n-600">
            {cleared ? "Cleared. Theme and panel layout are kept; change them above." : ""}
          </p>
        </div>
      </Section>
    </div>
  );
}
