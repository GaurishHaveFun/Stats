import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

import {
  getDrives,
  getGameAdvancedSeries,
  getGamesTeams,
  getReturningProduction,
  getSeasonAdvanced,
  getSeasonStats,
  getTeamGames,
} from "@/lib/cfbd";
import { readPlayerHighlights } from "@/lib/player-highlights";
import type {
  DriveRow,
  EfficiencyStat,
  ExplosivenessStat,
  FieldPositionStat,
  FinishingDrivesStat,
  Game,
  GameAdvancedStats,
  GamesTeamsRow,
  PassingDownsStat,
  PowerSuccessStat,
  RankInfo,
  ReturningProduction,
  ReturningProductionStat,
  SeasonAdvancedStats,
  SeasonStatRow,
  SeriesPoint,
  TeamStatsPayload,
  TurnoversStat,
} from "@/lib/types";

function rankOf(
  values: { team: string; value: number }[],
  team: string,
  opts: { lowerIsBetter?: boolean } = {},
): RankInfo | null {
  const sorted = [...values].sort((a, b) =>
    opts.lowerIsBetter ? a.value - b.value : b.value - a.value,
  );
  const index = sorted.findIndex((row) => row.team === team);
  if (index === -1 || sorted.length === 0) return null;
  const total = sorted.length;
  const rank = index + 1;
  const percentile = total > 1 ? ((total - rank) / (total - 1)) * 100 : 100;
  return { rank, total, percentile };
}

/** Per-game (offense === team) drive aggregates, keyed by gameId: average
 * starting field position, and finishing-drives (scoring-opportunity) stats.
 * A drive counts as a "scoring opportunity" if it reached inside the
 * opponent's 40 at any point — approximated as min(start, end) <= 40, since
 * CFBD only precomputes the exact figure at the season level. */
function summarizeDrivesByGame(
  drives: DriveRow[],
  team: string,
): Map<number, { averageStart: number | null; opportunities: number; points: number }> {
  const byGame = new Map<number, DriveRow[]>();
  for (const d of drives) {
    if (d.offense !== team) continue;
    const list = byGame.get(d.gameId) ?? [];
    list.push(d);
    byGame.set(d.gameId, list);
  }

  const out = new Map<
    number,
    { averageStart: number | null; opportunities: number; points: number }
  >();
  for (const [gameId, gameDrives] of byGame) {
    const starts = gameDrives
      .map((d) => d.startYardsToGoal)
      .filter((v): v is number => typeof v === "number");
    const averageStart = starts.length
      ? starts.reduce((a, b) => a + b, 0) / starts.length
      : null;

    let opportunities = 0;
    let points = 0;
    for (const d of gameDrives) {
      const vals = [d.startYardsToGoal, d.endYardsToGoal].filter(
        (v): v is number => typeof v === "number",
      );
      if (!vals.length || Math.min(...vals) > 40) continue;
      opportunities += 1;
      if (d.driveResult === "TD") points += 7;
      else if (d.driveResult === "FG") points += 3;
    }

    out.set(gameId, { averageStart, opportunities, points });
  }
  return out;
}

function buildReturningProduction(
  team: string,
  teamRows: ReturningProduction[],
  leagueRows: ReturningProduction[],
): ReturningProductionStat {
  const empty: ReturningProductionStat = {
    available: false,
    percentPPA: null,
    percentPassingPPA: null,
    percentRushingPPA: null,
    percentReceivingPPA: null,
    usage: null,
    rank: null,
  };

  const row = teamRows[0];
  if (!row || typeof row.percentPPA !== "number") return empty;

  const rank = rankOf(
    leagueRows
      .filter((r) => typeof r.percentPPA === "number")
      .map((r) => ({ team: r.team, value: r.percentPPA as number })),
    team,
  );

  return {
    available: true,
    percentPPA: row.percentPPA,
    percentPassingPPA: row.percentPassingPPA ?? null,
    percentRushingPPA: row.percentRushingPPA ?? null,
    percentReceivingPPA: row.percentReceivingPPA ?? null,
    usage: row.usage ?? null,
    rank,
  };
}

function buildPassingDowns(
  team: string,
  teamSeason: SeasonAdvancedStats[],
  leagueSeason: SeasonAdvancedStats[],
  gameSeries: GameAdvancedStats[],
): PassingDownsStat {
  const row = teamSeason[0];
  const successRate = row?.offense?.passingDowns?.successRate ?? null;
  const standardDownsSuccessRate = row?.offense?.standardDowns?.successRate ?? null;

  const rank = rankOf(
    leagueSeason
      .filter((r) => typeof r?.offense?.passingDowns?.successRate === "number")
      .map((r) => ({
        team: r.team,
        value: r.offense.passingDowns.successRate as number,
      })),
    team,
  );

  const series: SeriesPoint[] = gameSeries
    .filter((g) => typeof g?.offense?.passingDowns?.successRate === "number")
    .sort((a, b) => a.week - b.week)
    .map((g) => ({
      week: g.week,
      opponent: g.opponent ?? null,
      value: g.offense.passingDowns.successRate as number,
    }));

  return {
    available: successRate !== null || series.length > 0,
    successRate,
    standardDownsSuccessRate,
    rank,
    series,
  };
}

function buildPowerSuccess(
  team: string,
  teamSeason: SeasonAdvancedStats[],
  leagueSeason: SeasonAdvancedStats[],
  gameSeries: GameAdvancedStats[],
): PowerSuccessStat {
  const row = teamSeason[0];
  const successRate = row?.offense?.powerSuccess ?? null;

  const rank = rankOf(
    leagueSeason
      .filter((r) => typeof r?.offense?.powerSuccess === "number")
      .map((r) => ({ team: r.team, value: r.offense.powerSuccess as number })),
    team,
  );

  const series: SeriesPoint[] = gameSeries
    .filter((g) => typeof g?.offense?.powerSuccess === "number")
    .sort((a, b) => a.week - b.week)
    .map((g) => ({
      week: g.week,
      opponent: g.opponent ?? null,
      value: g.offense.powerSuccess as number,
    }));

  return {
    available: successRate !== null || series.length > 0,
    successRate,
    rank,
    series,
  };
}

function buildExplosiveness(
  team: string,
  teamSeason: SeasonAdvancedStats[],
  leagueSeason: SeasonAdvancedStats[],
  gameSeries: GameAdvancedStats[],
): ExplosivenessStat {
  const row = teamSeason[0];
  const explosivenessValue = row?.offense?.explosiveness ?? null;

  const leagueValues = leagueSeason
    .filter((r) => typeof r?.offense?.explosiveness === "number")
    .map((r) => ({ team: r.team, value: r.offense.explosiveness as number }));

  const rank = rankOf(leagueValues, team);
  const leagueAverage = leagueValues.length
    ? leagueValues.reduce((sum, r) => sum + r.value, 0) / leagueValues.length
    : null;

  const series: SeriesPoint[] = gameSeries
    .filter((g) => typeof g?.offense?.explosiveness === "number")
    .sort((a, b) => a.week - b.week)
    .map((g) => ({
      week: g.week,
      opponent: g.opponent ?? null,
      value: g.offense.explosiveness as number,
    }));

  return {
    available: explosivenessValue !== null || series.length > 0,
    explosiveness: explosivenessValue,
    leagueAverage,
    rank,
    series,
  };
}

function buildEfficiency(
  team: string,
  teamSeason: SeasonAdvancedStats[],
  leagueSeason: SeasonAdvancedStats[],
  gameSeries: GameAdvancedStats[],
): EfficiencyStat {
  const row = teamSeason[0];
  const successRate = row?.offense?.successRate ?? null;

  const rank = rankOf(
    leagueSeason
      .filter((r) => typeof r?.offense?.successRate === "number")
      .map((r) => ({ team: r.team, value: r.offense.successRate as number })),
    team,
  );

  const series: SeriesPoint[] = gameSeries
    .filter((g) => typeof g?.offense?.successRate === "number")
    .sort((a, b) => a.week - b.week)
    .map((g) => ({
      week: g.week,
      opponent: g.opponent ?? null,
      value: g.offense.successRate as number,
    }));

  return {
    available: successRate !== null || series.length > 0,
    successRate,
    rank,
    series,
  };
}

function buildFieldPosition(
  team: string,
  teamSeason: SeasonAdvancedStats[],
  leagueSeason: SeasonAdvancedStats[],
  games: Game[],
  drives: DriveRow[],
): FieldPositionStat {
  const row = teamSeason[0];
  const averageStart = row?.offense?.fieldPosition?.averageStart ?? null;

  const rank = rankOf(
    leagueSeason
      .filter((r) => typeof r?.offense?.fieldPosition?.averageStart === "number")
      .map((r) => ({ team: r.team, value: r.offense.fieldPosition.averageStart as number })),
    team,
    { lowerIsBetter: true },
  );

  const byGame = summarizeDrivesByGame(drives, team);
  const series: SeriesPoint[] = games
    .filter((g) => g.completed && byGame.get(g.id)?.averageStart != null)
    .sort((a, b) => a.week - b.week)
    .map((g) => ({
      week: g.week,
      opponent: g.homeTeam === team ? g.awayTeam : g.homeTeam,
      value: byGame.get(g.id)!.averageStart as number,
    }));

  return {
    available: averageStart !== null || series.length > 0,
    averageStart,
    rank,
    series,
  };
}

function buildFinishingDrives(
  team: string,
  teamSeason: SeasonAdvancedStats[],
  leagueSeason: SeasonAdvancedStats[],
  games: Game[],
  drives: DriveRow[],
): FinishingDrivesStat {
  const row = teamSeason[0];
  const scoringOpportunities = row?.offense?.totalOpportunies ?? null;
  const pointsPerOpportunity = row?.offense?.pointsPerOpportunity ?? null;

  const leagueValues = leagueSeason
    .filter((r) => typeof r?.offense?.pointsPerOpportunity === "number")
    .map((r) => ({ team: r.team, value: r.offense.pointsPerOpportunity as number }));

  const rank = rankOf(leagueValues, team);
  const leagueAveragePointsPerOpportunity = leagueValues.length
    ? leagueValues.reduce((sum, r) => sum + r.value, 0) / leagueValues.length
    : null;

  const byGame = summarizeDrivesByGame(drives, team);
  const series: SeriesPoint[] = games
    .filter((g) => g.completed && (byGame.get(g.id)?.opportunities ?? 0) > 0)
    .sort((a, b) => a.week - b.week)
    .map((g) => {
      const stats = byGame.get(g.id)!;
      return {
        week: g.week,
        opponent: g.homeTeam === team ? g.awayTeam : g.homeTeam,
        value: stats.points / stats.opportunities,
      };
    });

  return {
    available:
      scoringOpportunities !== null || pointsPerOpportunity !== null || series.length > 0,
    scoringOpportunities,
    pointsPerOpportunity,
    leagueAveragePointsPerOpportunity,
    rank,
    series,
  };
}

function buildTurnovers(
  team: string,
  seasonStats: SeasonStatRow[],
  leagueSeasonStats: SeasonStatRow[],
  games: Game[],
  gamesTeams: GamesTeamsRow[],
): TurnoversStat {
  const turnoversRow = seasonStats.find((r) => r.statName === "turnovers");
  const turnoversForcedRow = seasonStats.find((r) => r.statName === "turnoversOpponent");

  const turnovers = typeof turnoversRow?.statValue === "number" ? turnoversRow.statValue : null;
  const turnoversForced =
    typeof turnoversForcedRow?.statValue === "number" ? turnoversForcedRow.statValue : null;
  const margin =
    turnovers !== null && turnoversForced !== null ? turnoversForced - turnovers : null;

  const giveaways = new Map<string, number>();
  const takeaways = new Map<string, number>();
  for (const row of leagueSeasonStats) {
    if (typeof row.statValue !== "number") continue;
    if (row.statName === "turnovers") giveaways.set(row.team, row.statValue);
    else if (row.statName === "turnoversOpponent") takeaways.set(row.team, row.statValue);
  }
  const rank = rankOf(
    [...giveaways.keys()]
      .filter((t) => takeaways.has(t))
      .map((t) => ({ team: t, value: (takeaways.get(t) as number) - (giveaways.get(t) as number) })),
    team,
  );

  const gameById = new Map(games.map((g) => [g.id, g]));
  const series: SeriesPoint[] = gamesTeams
    .map((row): SeriesPoint | null => {
      const game = gameById.get(row.id);
      if (!game || !game.completed) return null;
      const mine = row.teams.find((t) => t.team === team);
      const opp = row.teams.find((t) => t.team !== team);
      if (!mine || !opp) return null;
      const mineVal = Number(mine.stats.find((s) => s.category === "turnovers")?.stat);
      const oppVal = Number(opp.stats.find((s) => s.category === "turnovers")?.stat);
      if (Number.isNaN(mineVal) || Number.isNaN(oppVal)) return null;
      return { week: game.week, opponent: opp.team, value: oppVal - mineVal };
    })
    .filter((p): p is SeriesPoint => p !== null)
    .sort((a, b) => a.week - b.week);

  return {
    available: turnovers !== null || turnoversForced !== null || series.length > 0,
    turnovers,
    turnoversForced,
    margin,
    rank,
    series,
  };
}

/** Last season whose numbers are final and won't change again. Payloads for
 * this year and earlier are served from the static snapshots in
 * data/team-stats/ (see scripts/generate-season-snapshots.ts) instead of
 * hitting CFBD, since re-fetching a completed season on every request/cold
 * start bought nothing but latency and rate-limit risk. */
const LAST_STATIC_SEASON = 2025;

function readSnapshot(team: string, year: number): TeamStatsPayload | null {
  if (year > LAST_STATIC_SEASON) return null;
  try {
    const filePath = path.join(process.cwd(), "data", "team-stats", `${team}-${year}.json`);
    return JSON.parse(readFileSync(filePath, "utf-8")) as TeamStatsPayload;
  } catch {
    // No snapshot for this team/year (e.g. a team outside the two we track
    // historically) — fall through to a live CFBD fetch below.
    return null;
  }
}

/**
 * Builds the full team-stats payload for one team/year. Each unique CFBD
 * endpoint+params combo is fetched exactly once here and shared across every
 * stat builder below (they used to each fetch their own copy of e.g.
 * getSeasonAdvanced(year, team), multiplying identical network round-trips
 * on a cold cache). Used directly by the server-rendered dashboard page (so
 * the first paint doesn't wait on an extra client round trip) and by the
 * /api/team-stats route (for client-side team/year switches).
 */
export async function getTeamStatsPayload(team: string, year: number): Promise<TeamStatsPayload> {
  const snapshot = readSnapshot(team, year);
  if (snapshot) return { ...snapshot, playerHighlights: readPlayerHighlights(team, year) };

  const [
    games,
    teamReturning,
    leagueReturning,
    teamSeason,
    leagueSeason,
    gameSeries,
    seasonStats,
    leagueSeasonStats,
    drives,
    gamesTeams,
  ] = await Promise.all([
    getTeamGames(year, team).catch(() => [] as Game[]),
    getReturningProduction(year, team).catch(() => []),
    getReturningProduction(year).catch(() => []),
    getSeasonAdvanced(year, team).catch(() => []),
    getSeasonAdvanced(year).catch(() => []),
    getGameAdvancedSeries(year, team).catch(() => []),
    getSeasonStats(year, team).catch(() => []),
    getSeasonStats(year).catch(() => []),
    getDrives(year, team).catch(() => []),
    getGamesTeams(year, team).catch(() => []),
  ]);

  const gamesPlayed = games.filter((g) => g.completed).length;

  const returningProduction = buildReturningProduction(team, teamReturning, leagueReturning);
  const passingDowns = buildPassingDowns(team, teamSeason, leagueSeason, gameSeries);
  const powerSuccess = buildPowerSuccess(team, teamSeason, leagueSeason, gameSeries);
  const explosiveness = buildExplosiveness(team, teamSeason, leagueSeason, gameSeries);
  const efficiency = buildEfficiency(team, teamSeason, leagueSeason, gameSeries);
  const fieldPosition = buildFieldPosition(team, teamSeason, leagueSeason, games, drives);
  const finishingDrives = buildFinishingDrives(team, teamSeason, leagueSeason, games, drives);
  const turnovers = buildTurnovers(team, seasonStats, leagueSeasonStats, games, gamesTeams);

  return {
    team,
    year,
    gamesPlayed,
    returningProduction,
    passingDowns,
    powerSuccess,
    explosiveness,
    efficiency,
    fieldPosition,
    finishingDrives,
    turnovers,
    playerHighlights: readPlayerHighlights(team, year),
  };
}
