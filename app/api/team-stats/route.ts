import { NextResponse } from "next/server";

import { getTeamStatsPayload } from "@/lib/team-stats";

/** Matches the CFBD fetch revalidate window in lib/cfbd.ts — CFBD data
 * changes at most weekly during the season, so Vercel can serve this route
 * straight from cache instead of re-running the handler on every request. */
export const revalidate = 21600;

const DEFAULT_TEAM = "Georgia";
const DEFAULT_YEAR = 2025;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const team = searchParams.get("team")?.trim() || DEFAULT_TEAM;
  const yearParam = Number(searchParams.get("year"));
  const year = Number.isFinite(yearParam) && yearParam > 1900 ? yearParam : DEFAULT_YEAR;

  try {
    const payload = await getTeamStatsPayload(team, year);
    return NextResponse.json(payload);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: "Failed to load team stats", detail: message, team, year },
      { status: 502 },
    );
  }
}
