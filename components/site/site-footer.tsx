import Link from "next/link";

import { BrandLogo } from "@/components/brand/brand-logo";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "/explore", label: "Live map" },
      { href: "/insights", label: "Insights" },
      { href: "/#how-it-works", label: "How it works" },
    ],
  },
  {
    title: "Data",
    links: [
      { href: "/#data", label: "Sources & methodology" },
      { href: "https://api-portal.tfl.gov.uk/", label: "TfL Unified API", external: true },
      { href: "https://huggingface.co/datasets/feregrino/london-cycles", label: "Historical dataset", external: true },
    ],
  },
  {
    title: "About",
    links: [{ href: "/privacy", label: "Privacy" }],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="pb-safe border-t border-n-200 bg-n-0">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-xs">
          <BrandLogo size={26} />
          <p className="mt-4 text-caption text-n-600">
            Live bike availability and data-driven cycling insights across London.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="eyebrow text-n-500">{col.title}</h2>
            <ul className="mt-3 flex flex-col gap-2">
              {col.links.map((l) => (
                <li key={l.href}>
                  {"external" in l ? (
                    <a href={l.href} target="_blank" rel="noopener noreferrer" className="text-ui text-n-700 hover:text-ink hover:underline">
                      {l.label}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  ) : (
                    <Link href={l.href} className="text-ui text-n-700 hover:text-ink hover:underline">
                      {l.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-n-200">
        <div className="container-page flex flex-col gap-3 py-6 text-caption text-n-500 md:flex-row md:items-start md:justify-between">
          <div className="flex max-w-2xl flex-col gap-1">
            <p>
              <strong className="font-semibold text-n-700">Powered by TfL Open Data.</strong> Contains OS data © Crown copyright
              and database rights 2016 and Geomni UK Map data © and database rights [2019].
            </p>
            <p>
              Historical analysis uses the <span className="whitespace-nowrap">feregrino/london-cycles</span> dataset (CC BY-SA
              3.0), derived from the TfL BikePoint API.
            </p>
          </div>
          <p className="max-w-sm md:text-right">
            CyclePulse is an independent project. It is not affiliated with or endorsed by Transport for London.
          </p>
        </div>
      </div>
    </footer>
  );
}
