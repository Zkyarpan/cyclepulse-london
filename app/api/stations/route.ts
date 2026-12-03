import { getLiveNetwork } from "@/lib/tfl/client";
import { toCompactNetwork } from "@/lib/tfl/compact";

/**
 * GET /api/stations — compact live availability for client features
 * (command palette search, map). Served from the shared 60 s server cache, so
 * many clients cost at most one TfL request per minute.
 */
export async function GET() {
  const result = await getLiveNetwork();
  if (!result.ok) {
    return Response.json(
      { error: result.error, message: result.message },
      { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "30" } },
    );
  }
  return Response.json(toCompactNetwork(result.data), {
    headers: {
      // Short shared cache at the CDN; clients always see `fetchedAt` and judge freshness.
      "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=30",
    },
  });
}
