import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

import { getPlayerPPASeason, getPlayerSeasonStats } from "@/lib/cfbd";
import type { PlayerHighlights, PlayerLeaderboardEntry, PlayerSeasonStatRow } from "@/lib/types";

/** CFBD's PPA endpoint doesn't expose a play count, so we gate on cumulative total PPA
 * instead — below this, a player's average PPA is too likely to be a small-sample fluke
 * (e.g. one huge play in mop-up duty) to call them "most efficient". */
const MIN_TOTAL_PPA = 5;

const LEADERBOARD_SIZE = 10;

function qualifiedByPPA(ppaRows: Awaited<ReturnType<typeof getPlayerPPASeason>>) {
  return ppaRows
    .filter((r) => typeof r.averagePPA?.all === "number" && (r.totalPPA?.all ?? 0) >= MIN_TOTAL_PPA)
    .sort((a, b) => (b.averagePPA.all as number) - (a.averagePPA.all as number));
}

function buildEfficiencyLeader(
  qualified: ReturnType<typeof qualifiedByPPA>,
): PlayerHighlights["efficiency"] {
  const leader = qualified[0];
  if (!leader) return null;

  return {
    player: leader.name,
    position: leader.position,
    metricLabel: "PPA/play",
    value: leader.averagePPA.all as number,
    detail: `${(leader.totalPPA.all as number).toFixed(1)} total PPA this season (min. ${MIN_TOTAL_PPA} to qualify).`,
  };
}

function buildEfficiencyLeaderboard(
  qualified: ReturnType<typeof qualifiedByPPA>,
): PlayerLeaderboardEntry[] {
  return qualified.slice(0, LEADERBOARD_SIZE).map((row) => ({
    player: row.name,
    position: row.position,
    value: row.averagePPA.all as number,
  }));
}

/** Takeaways live in two separate CFBD categories: interceptions (statType "INT") and
 * fumbles (statType "REC", i.e. fumbles recovered) — there's no single "defensive" row
 * for either. */
function buildTurnoversLeader(statRows: PlayerSeasonStatRow[]): PlayerHighlights["turnovers"] {
  const takeaways = new Map<string, number>();
  for (const row of statRows) {
    const isTakeaway =
      (row.category === "interceptions" && row.statType === "INT") ||
      (row.category === "fumbles" && row.statType === "REC");
    if (!isTakeaway) continue;
    const value = Number(row.stat);
    if (Number.isNaN(value)) continue;
    takeaways.set(row.player, (takeaways.get(row.player) ?? 0) + value);
  }

  let leaderName: string | null = null;
  let leaderValue = 0;
  for (const [player, value] of takeaways) {
    if (value > leaderValue) {
      leaderName = player;
      leaderValue = value;
    }
  }
  if (!leaderName) return null;

  return {
    player: leaderName,
    position: null,
    metricLabel: "takeaways",
    value: leaderValue,
    detail: "Interceptions + fumble recoveries this season.",
  };
}

/**
 * Fetches CFBD player data live and computes this season's leaders. Only used by
 * scripts/generate-player-highlights.ts — the app itself only ever reads the
 * hardcoded snapshots via readPlayerHighlights() below.
 */
export async function computePlayerHighlights(team: string, year: number): Promise<PlayerHighlights> {
  const [ppaRows, seasonStats] = await Promise.all([
    getPlayerPPASeason(year, team).catch(() => []),
    getPlayerSeasonStats(year, team).catch(() => []),
  ]);
  const qualified = qualifiedByPPA(ppaRows);

  return {
    efficiency: buildEfficiencyLeader(qualified),
    turnovers: buildTurnoversLeader(seasonStats),
    efficiencyLeaderboard: buildEfficiencyLeaderboard(qualified),
  };
}

/**
 * Reads data/player-highlights/<Team>-<Year>.json written by
 * scripts/generate-player-highlights.ts. Returns null if there is no snapshot
 * for this team/year (e.g. a live/current season, or a team we don't track).
 */
export function readPlayerHighlights(team: string, year: number): PlayerHighlights | null {
  try {
    const filePath = path.join(process.cwd(), "data", "player-highlights", `${team}-${year}.json`);
    return JSON.parse(readFileSync(filePath, "utf-8")) as PlayerHighlights;
  } catch {
    return null;
  }
}
