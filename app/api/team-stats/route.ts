import { NextResponse } from "next/server";

import {
  getGameAdvancedSeries,
  getReturningProduction,
  getSeasonAdvanced,
  getTeamGames,
} from "@/lib/cfbd";
import type {
  ExplosivenessStat,
  Game,
  PassingDownsStat,
  PowerSuccessStat,
  RankInfo,
  ReturningProductionStat,
  SeriesPoint,
  TeamStatsPayload,
} from "@/lib/types";

export const dynamic = "force-dynamic";

const DEFAULT_TEAM = "Georgia";
const DEFAULT_YEAR = 2025;

function rankOf(values: { team: string; value: number }[], team: string): RankInfo | null {
  const sorted = [...values].sort((a, b) => b.value - a.value);
  const index = sorted.findIndex((row) => row.team === team);
  if (index === -1 || sorted.length === 0) return null;
  const total = sorted.length;
  const rank = index + 1;
  const percentile = total > 1 ? ((total - rank) / (total - 1)) * 100 : 100;
  return { rank, total, percentile };
}

async function buildReturningProduction(
  year: number,
  team: string,
): Promise<ReturningProductionStat> {
  const empty: ReturningProductionStat = {
    available: false,
    percentPPA: null,
    percentPassingPPA: null,
    percentRushingPPA: null,
    percentReceivingPPA: null,
    usage: null,
    rank: null,
  };

  const [teamRows, leagueRows] = await Promise.all([
    getReturningProduction(year, team).catch(() => []),
    getReturningProduction(year).catch(() => []),
  ]);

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

async function buildPassingDowns(year: number, team: string): Promise<PassingDownsStat> {
  const [teamSeason, leagueSeason, gameSeries] = await Promise.all([
    getSeasonAdvanced(year, team).catch(() => []),
    getSeasonAdvanced(year).catch(() => []),
    getGameAdvancedSeries(year, team).catch(() => []),
  ]);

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

async function buildPowerSuccess(year: number, team: string): Promise<PowerSuccessStat> {
  const [teamSeason, leagueSeason, gameSeries] = await Promise.all([
    getSeasonAdvanced(year, team).catch(() => []),
    getSeasonAdvanced(year).catch(() => []),
    getGameAdvancedSeries(year, team).catch(() => []),
  ]);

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

async function buildExplosiveness(year: number, team: string): Promise<ExplosivenessStat> {
  const [teamSeason, leagueSeason, gameSeries] = await Promise.all([
    getSeasonAdvanced(year, team).catch(() => []),
    getSeasonAdvanced(year).catch(() => []),
    getGameAdvancedSeries(year, team).catch(() => []),
  ]);

  const row = teamSeason[0];
  const explosivenessValue = row?.offense?.explosiveness ?? null;

  const rank = rankOf(
    leagueSeason
      .filter((r) => typeof r?.offense?.explosiveness === "number")
      .map((r) => ({ team: r.team, value: r.offense.explosiveness as number })),
    team,
  );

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
    rank,
    series,
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const team = searchParams.get("team")?.trim() || DEFAULT_TEAM;
  const yearParam = Number(searchParams.get("year"));
  const year = Number.isFinite(yearParam) && yearParam > 1900 ? yearParam : DEFAULT_YEAR;

  try {
    const games = await getTeamGames(year, team).catch(() => [] as Game[]);
    const gamesPlayed = games.filter((g) => g.completed).length;

    const [returningProduction, passingDowns, powerSuccess, explosiveness] = await Promise.all([
      buildReturningProduction(year, team),
      buildPassingDowns(year, team),
      buildPowerSuccess(year, team),
      buildExplosiveness(year, team),
    ]);

    const payload: TeamStatsPayload = {
      team,
      year,
      gamesPlayed,
      returningProduction,
      passingDowns,
      powerSuccess,
      explosiveness,
    };

    return NextResponse.json(payload);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: "Failed to load team stats", detail: message, team, year },
      { status: 502 },
    );
  }
}
