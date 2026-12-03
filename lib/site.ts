export const SITE = {
  name: "CyclePulse",
  title: "CyclePulse London: live bike and dock availability",
  description:
    "Find your next ride. Live bicycle availability and data-driven cycling insights across London, powered by TfL open data.",
  shortDescription: "Live bike availability and cycling insights for London.",
} as const;

/**
 * Canonical origin for metadata (Open Graph, sitemap). Set NEXT_PUBLIC_SITE_URL
 * in production; Vercel's production URL is used as a fallback.
 */
export function siteUrl(): URL {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return new URL(explicit);
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return new URL(`https://${vercel}`);
  return new URL("http://localhost:3000");
}
