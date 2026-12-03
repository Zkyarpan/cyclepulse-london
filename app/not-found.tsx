import Link from "next/link";

import { BrandLogo } from "@/components/brand/brand-logo";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="pt-safe container-page flex h-[var(--cp-nav-h)] items-center">
        <Link href="/" aria-label="CyclePulse home">
          <BrandLogo size={26} />
        </Link>
      </header>
      <main id="main" className="grid flex-1 place-items-center px-6 pb-24">
        <EmptyState
          eyebrow="404"
          title="This street doesn’t have a dock"
          actions={
            <>
              <Button asChild size="lg" className="h-11 rounded-xl px-4">
                <Link href="/explore">Open the map</Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="h-11 rounded-xl px-4">
                <Link href="/">Ask the agent</Link>
              </Button>
            </>
          }
        >
          <p>The page you’re looking for doesn’t exist or has moved.</p>
        </EmptyState>
      </main>
    </div>
  );
}
