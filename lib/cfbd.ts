import "server-only";

import type {
  DriveRow,
  FbsTeam,
  Game,
  GameAdvancedStats,
  GamesTeamsRow,
  PlayerPPARow,
  PlayerSeasonStatRow,
  ReturningProduction,
  SeasonAdvancedStats,
  SeasonStatRow,
} from "@/lib/types";

const BASE_URL = "https://api.collegefootballdata.com";
/** 6 hours — CFBD data changes at most weekly during the season. */
const REVALIDATE_SECONDS = 21600;

type Params = Record<string, string | number | undefined | null>;

/**
 * Server-only fetch helper for the CFBD API.
 * The API key is read from process.env here and never crosses to the client.
 */
export async function cfbdFetch<T>(path: string, params: Params = {}): Promise<T> {
  const apiKey = process.env.CFBD_API_KEY;
  if (!apiKey) {
    throw new Error("CFBD_API_KEY is not set in the environment");
  }

  const url = new URL(path, BASE_URL);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
    },
    next: { revalidate: REVALIDATE_SECONDS },
  });

  if (!res.ok) {
    // Never include the key or the Authorization header in the error.
    throw new Error(
      `CFBD request failed: ${res.status} ${res.statusText} for ${url.pathname}${url.search}`,
    );
  }

  return (await res.json()) as T;
}

export async function getFbsTeams(year: number): Promise<FbsTeam[]> {
  return cfbdFetch<FbsTeam[]>("/teams/fbs", { year });
}

export async function getReturningProduction(
  year: number,
  team?: string,
): Promise<ReturningProduction[]> {
  return cfbdFetch<ReturningProduction[]>("/player/returning", { year, team });
}

export async function getSeasonAdvanced(
  year: number,
  team?: string,
): Promise<SeasonAdvancedStats[]> {
  return cfbdFetch<SeasonAdvancedStats[]>("/stats/season/advanced", { year, team });
}

export async function getGameAdvancedSeries(
  year: number,
  team: string,
): Promise<GameAdvancedStats[]> {
  return cfbdFetch<GameAdvancedStats[]>("/stats/game/advanced", {
    year,
    team,
    seasonType: "regular",
  });
}

export async function getTeamGames(year: number, team: string): Promise<Game[]> {
  return cfbdFetch<Game[]>("/games", { year, team, seasonType: "regular" });
}

/** `/stats/season?year=[&team=]` — plain (non-advanced) season stats, one row per statName. */
export async function getSeasonStats(year: number, team?: string): Promise<SeasonStatRow[]> {
  return cfbdFetch<SeasonStatRow[]>("/stats/season", { year, team });
}

/**
 * `/drives?year=&seasonType=regular&team=` — every drive from both offenses
 * in every game `team` played that season (not just `team`'s own drives).
 * Used to derive per-game field position / finishing-drives values, which
 * CFBD only precomputes at the season level.
 */
export async function getDrives(year: number, team: string): Promise<DriveRow[]> {
  return cfbdFetch<DriveRow[]>("/drives", { year, seasonType: "regular", team });
}

/**
 * `/games/teams?year=&seasonType=regular&team=` — per-game box-score-style
 * stats (including turnovers) for both teams in every game `team` played.
 */
export async function getGamesTeams(year: number, team: string): Promise<GamesTeamsRow[]> {
  return cfbdFetch<GamesTeamsRow[]>("/games/teams", { year, seasonType: "regular", team });
}

/** `/ppa/players/season?year=&team=` — per-player average PPA for the season. */
export async function getPlayerPPASeason(year: number, team?: string): Promise<PlayerPPARow[]> {
  return cfbdFetch<PlayerPPARow[]>("/ppa/players/season", { year, team });
}

/** `/stats/player/season?year=&team=&category=` — per-player season stats, one row per statType. */
export async function getPlayerSeasonStats(
  year: number,
  team?: string,
  category?: string,
): Promise<PlayerSeasonStatRow[]> {
  return cfbdFetch<PlayerSeasonStatRow[]>("/stats/player/season", { year, team, category });
}
