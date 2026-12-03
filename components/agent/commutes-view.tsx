"use client";

import { Bookmark02Icon, Delete02Icon, PlayIcon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Icon } from "@/components/ui/icon";
import { distanceMetres, formatDistance } from "@/lib/explore/distance";
import { deleteCommute, useCommutes, usePreferences } from "@/lib/prefs/storage";

import { useAgent } from "./agent-provider";

/** Commutes saved in this browser. "Check now" runs a live journey plan through the agent. */
export function CommutesView() {
  const commutes = useCommutes();
  const prefs = usePreferences();
  const agent = useAgent();
  const router = useRouter();
  const [confirming, setConfirming] = useState<string | null>(null);

  if (commutes.length === 0) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl bg-n-0 p-6 text-center ring-1 ring-n-200">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-green-wash text-green-ink">
          <Icon icon={Bookmark02Icon} className="size-6" />
        </span>
        <h2 className="mt-4 text-h3 text-ink">No saved commutes yet</h2>
        <p className="mt-2 text-ui text-n-600">
          Plan a journey between two named places, then choose “Save as commute” on the result. Journeys that start from your device location can’t be saved, so
          your location is never stored.
        </p>
        <Link href="/journey" className="mt-5 inline-flex h-11 items-center rounded-xl bg-forest px-4 text-ui font-semibold text-on-accent">
          Plan a journey
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-4">
      <ul className="space-y-3">
        {commutes.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-4 rounded-2xl bg-n-0 p-4 ring-1 ring-n-200">
            <div className="min-w-0 flex-1">
              <p className="text-ui font-semibold text-ink">{c.name}</p>
              <p className="mt-0.5 text-caption text-n-600">
                {c.from.label} → {c.to.label}
              </p>
              <p className="num mt-1 text-micro tracking-normal text-n-500">{formatDistance(distanceMetres(c.from, c.to))} apart in a straight line</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  agent.send(`Check my commute: ${c.name}`, { kind: "commute", commute: c.id, ebike: prefs.ebike, plenty: false, rule: "structured" });
                  router.push("/");
                }}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-forest px-3.5 text-ui font-semibold text-on-accent"
              >
                <Icon icon={PlayIcon} className="size-4" />
                Check now
              </button>
              {confirming === c.id ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      deleteCommute(c.id);
                      setConfirming(null);
                    }}
                    className="h-10 rounded-xl bg-out-wash px-3 text-ui font-semibold text-out-ink"
                  >
                    Delete
                  </button>
                  <button type="button" onClick={() => setConfirming(null)} className="h-10 rounded-xl px-3 text-ui font-semibold text-n-600 hover:bg-n-100">
                    Keep
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setConfirming(c.id)} className="grid size-10 place-items-center rounded-xl text-n-600 ring-1 ring-n-200 hover:text-out-ink">
                  <Icon icon={Delete02Icon} className="size-[18px]" label={`Delete ${c.name}`} />
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <p className="text-caption text-n-500">
        Saved only in this browser ({commutes.length} of 10). “Check now” fetches live TfL counts once; CyclePulse doesn’t watch commutes in the background.
      </p>
    </div>
  );
}
