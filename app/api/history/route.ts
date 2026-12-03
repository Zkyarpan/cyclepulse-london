import { buildHistorySummary } from "@/lib/historical/summary";

/**
 * GET /api/history — the validated May 2022 historical summary, compacted for
 * the agent and Intelligence views. Built once at build time (no request data),
 * so it is served as a static file.
 */
export function GET() {
  return Response.json(buildHistorySummary());
}
