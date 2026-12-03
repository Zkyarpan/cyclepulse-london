"use client";

import { Alert02Icon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import { useEffect } from "react";

import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="grid min-h-[70dvh] place-items-center px-6 py-16">
      <EmptyState
        eyebrow="Something went wrong"
        title="We hit a pothole"
        visual={
          <span className="grid size-16 place-items-center rounded-2xl bg-low-wash text-low-ink">
            <Icon icon={Alert02Icon} className="size-7" />
          </span>
        }
        actions={
          <>
            <Button size="lg" className="h-11 rounded-xl px-4" onClick={reset}>
              Try again
            </Button>
            <Button asChild variant="outline" size="lg" className="h-11 rounded-xl px-4">
              <Link href="/">Home</Link>
            </Button>
          </>
        }
      >
        <p>This part of CyclePulse failed to load. Your data is safe; nothing is stored on our side.</p>
        {error.digest && <p className="num mt-3 text-caption text-n-500">Reference {error.digest}</p>}
      </EmptyState>
    </div>
  );
}
