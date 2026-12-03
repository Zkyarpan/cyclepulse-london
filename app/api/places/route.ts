import { searchPlaces } from "@/lib/tfl/places";

/**
 * GET /api/places?q=london+bridge — London place names resolved to TfL stop
 * locations, used by the agent to understand destinations. Server-side, so
 * any TfL key stays private and queries are cached for a day.
 */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2 || q.length > 60 || !/^[\p{L}\p{N}\s'’&.,()-]+$/u.test(q)) {
    return Response.json({ error: "invalid_query", message: "Use 2–60 letters, numbers or spaces." }, { status: 400 });
  }
  const result = await searchPlaces(q);
  if (!result.ok) {
    return Response.json({ error: "upstream", message: result.message }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  return Response.json(
    { query: q, places: result.places },
    { headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } },
  );
}
