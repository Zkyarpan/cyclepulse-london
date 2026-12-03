import Link from "next/link";

import { cn } from "@/lib/utils";

/**
 * Attribution required by TfL's transport data licence and the historical
 * dataset's CC BY-SA 3.0 terms, plus the non-endorsement statement. Keep the
 * wording in step with DATA_ATTRIBUTION.md.
 */
export function DataCredits({ className }: { className?: string }) {
  return (
    <footer id="credits" aria-label="Data sources and credits" className={cn("space-y-1.5 border-t border-n-200 pt-5 text-caption text-n-500", className)}>
      <p>
        <strong className="font-semibold text-n-700">Powered by TfL Open Data.</strong> Contains OS data © Crown copyright and database rights 2016 and Geomni UK
        Map data © and database rights [2019].
      </p>
      <p>
        Historical analysis is adapted from the{" "}
        <a href="https://huggingface.co/datasets/feregrino/london-cycles" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">
          feregrino/london-cycles<span className="sr-only"> (opens in a new tab)</span>
        </a>{" "}
        dataset by feregrino, derived from the TfL BikePoint API and licensed under{" "}
        <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer license" className="underline underline-offset-2 hover:text-ink">
          CC BY-SA 3.0<span className="sr-only"> (opens in a new tab)</span>
        </a>
        . CyclePulse’s aggregated summaries of it are shared under the same licence. Map data © OpenStreetMap contributors, tiles by OpenFreeMap.
      </p>
      <p>
        CyclePulse is an independent project, not affiliated with or endorsed by Transport for London.{" "}
        <Link href="/privacy" className="underline underline-offset-2 hover:text-ink">
          Privacy
        </Link>
      </p>
    </footer>
  );
}
