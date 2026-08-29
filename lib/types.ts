/** Shared TypeScript shapes for CFBD API responses, the derived dashboard
 *  payload, and the offline backtest results file. */

/* ------------------------------------------------------------------ */
/* CFBD API shapes                                                     */
/* ------------------------------------------------------------------ */

export interface FbsTeam {
  id?: number;
  school: string;
  mascot?: string | null;
  abbreviation?: string | null;
  alternateNames?: string[] | null;
  conference?: string | null;
  division?: string | null;
  classification?: string | null;
  color?: string | null;
  alternateColor?: string | null;
}

/** `/player/returning?year=&team=` */
export interface ReturningProduction {
  season: number;
  team: string;
  conference: string | null;
  totalPPA: number | null;
  totalPassingPPA: number | null;
  totalReceivingPPA: number | null;
  totalRushingPPA: number | null;
  percentPPA: number | null;
  percentPassingPPA: number | null;
  percentReceivingPPA: number | null;
  percentRushingPPA: number | null;
  usage: number | null;
  passingUsage: number | null;
  receivingUsage: number | null;
  rushingUsage: number | null;
}

/** Nested downs object on the season endpoint (includes `rate`). */
export interface SeasonDowns {
  explosiveness: number | null;
  successRate: number | null;
  ppa: number | null;
  rate: number | null;
}

export interface SeasonAdvancedSide {
  powerSuccess: number | null;
  explosiveness: number | null;
  successRate: number | null;
  standardDowns: SeasonDowns;
  passingDowns: SeasonDowns;
  fieldPosition: {
    averageStart: number | null;
    averagePredictedPoints: number | null;
  };
  totalOpportunies: number | null;
  pointsPerOpportunity: number | null;
  [key: string]: unknown;
}

/** `/stats/season?year=[&team=]` — one row per (team, statName). */
export interface SeasonStatRow {
  season: number;
  team: string;
  conference: string | null;
  statName: string;
  statValue: number;
}

/** `/stats/season/advanced?year=[&team=]` */
export interface SeasonAdvancedStats {
  season: number;
  team: string;
  conference: string | null;
  offense: SeasonAdvancedSide;
  defense: SeasonAdvancedSide;
}

/** Nested downs object on the game endpoint (no `rate`). */
export interface GameDowns {
  explosiveness: number | null;
  successRate: number | null;
  ppa: number | null;
}

export interface GameAdvancedSide {
  powerSuccess: number | null;
  explosiveness: number | null;
  standardDowns: GameDowns;
  passingDowns: GameDowns;
  [key: string]: unknown;
}

/** `/stats/game/advanced?year=&team=&seasonType=regular` */
export interface GameAdvancedStats {
  gameId: number;
  season: number;
  week: number;
  team: string;
  opponent: string;
  offense: GameAdvancedSide;
  defense: GameAdvancedSide;
}

/** `/games?year=&team=&seasonType=regular` */
export interface Game {
  id: number;
  season?: number;
  week: number;
  seasonType?: string;
  completed: boolean;
  homeTeam: string;
  homePoints: number | null;
  awayTeam: string;
  awayPoints: number | null;
  [key: string]: unknown;
}

/** `/plays?year=&week=&team=&seasonType=regular` */
export interface Play {
  id: number | string;
  driveId?: number | string;
  gameId: number;
  offense: string;
  defense: string;
  home: string;
  away: string;
  period: number | null;
  clock?: unknown;
  yardline?: number | null;
  yardsToGoal: number | null;
  down: number | null;
  distance: number | null;
  yardsGained: number | null;
  scoring?: boolean;
  playType: string | null;
  playText: string | null;
  ppa?: number | null;
}

/** `/drives?year=&seasonType=regular&team=` (subset of fields we use) */
export interface DriveRow {
  id: string;
  gameId: number;
  offense: string;
  defense: string;
  startYardsToGoal: number | null;
  endYardsToGoal: number | null;
  driveResult: string;
  [key: string]: unknown;
}

/** `/games/teams?year=&seasonType=regular&team=` */
export interface GamesTeamsRow {
  id: number;
  teams: {
    team: string;
    homeAway: "home" | "away";
    points: number | null;
    stats: { category: string; stat: string }[];
  }[];
}

/** `/ppa/players/season?year=&team=` — one row per player. */
export interface PlayerPPARow {
  name: string;
  position: string | null;
  team: string;
  conference: string | null;
  averagePPA: {
    all: number | null;
    pass: number | null;
    rush: number | null;
    [key: string]: unknown;
  };
  totalPPA: {
    all: number | null;
    [key: string]: unknown;
  };
}

/** `/stats/player/season?year=&team=&category=` — one row per (player, statName). */
export interface PlayerSeasonStatRow {
  player: string;
  team: string;
  conference: string | null;
  category: string;
  statType: string;
  stat: string | number;
}

/* ------------------------------------------------------------------ */
/* Derived dashboard payload (`/api/team-stats`)                       */
/* ------------------------------------------------------------------ */

export interface SeriesPoint {
  week: number;
  opponent: string | null;
  value: number;
}

export interface RankInfo {
  rank: number;
  total: number;
  /** 0-100, higher = better. */
  percentile: number;
}

export interface ReturningProductionStat {
  available: boolean;
  percentPPA: number | null;
  percentPassingPPA: number | null;
  percentRushingPPA: number | null;
  percentReceivingPPA: number | null;
  usage: number | null;
  rank: RankInfo | null;
}

export interface PassingDownsStat {
  available: boolean;
  /** Season offense.passingDowns.successRate */
  successRate: number | null;
  standardDownsSuccessRate: number | null;
  rank: RankInfo | null;
  series: SeriesPoint[];
}

export interface PowerSuccessStat {
  available: boolean;
  /** Season offense.powerSuccess */
  successRate: number | null;
  rank: RankInfo | null;
  series: SeriesPoint[];
}

export interface ExplosivenessStat {
  available: boolean;
  /** Season offense.explosiveness (IsoPPP) */
  explosiveness: number | null;
  /** Mean offense.explosiveness across all FBS teams this season, for scale context. */
  leagueAverage: number | null;
  rank: RankInfo | null;
  series: SeriesPoint[];
}

export interface FieldPositionStat {
  available: boolean;
  /** yards-to-opponent-goal; LOWER is better. */
  averageStart: number | null;
  rank: RankInfo | null;
  series: SeriesPoint[];
}

export interface EfficiencyStat {
  available: boolean;
  /** Season offense.successRate (overall, not split by down type) */
  successRate: number | null;
  rank: RankInfo | null;
  series: SeriesPoint[];
}

export interface FinishingDrivesStat {
  available: boolean;
  scoringOpportunities: number | null;
  pointsPerOpportunity: number | null;
  /** Mean offense.pointsPerOpportunity across all FBS teams this season, for scale context. */
  leagueAveragePointsPerOpportunity: number | null;
  rank: RankInfo | null;
  series: SeriesPoint[];
}

export interface TurnoversStat {
  available: boolean;
  turnovers: number | null;
  turnoversForced: number | null;
  margin: number | null;
  rank: RankInfo | null;
  series: SeriesPoint[];
}

/** One "leader" fact for a stat tile's player callout. */
export interface PlayerHighlight {
  player: string;
  position: string | null;
  metricLabel: string;
  value: number;
  /** Short human sentence for the modal, e.g. sample-size/qualification context. */
  detail: string;
}

/** One row in a "top N players" leaderboard chart. */
export interface PlayerLeaderboardEntry {
  player: string;
  position: string | null;
  value: number;
}

export interface PlayerHighlights {
  efficiency: PlayerHighlight | null;
  turnovers: PlayerHighlight | null;
  /** Top 10 players by average PPA/play (same qualification as `efficiency`). */
  efficiencyLeaderboard: PlayerLeaderboardEntry[];
}

export interface TeamStatsPayload {
  team: string;
  year: number;
  gamesPlayed: number;
  returningProduction: ReturningProductionStat;
  passingDowns: PassingDownsStat;
  powerSuccess: PowerSuccessStat;
  explosiveness: ExplosivenessStat;
  efficiency: EfficiencyStat;
  fieldPosition: FieldPositionStat;
  finishingDrives: FinishingDrivesStat;
  turnovers: TurnoversStat;
  playerHighlights: PlayerHighlights | null;
}

/* ------------------------------------------------------------------ */
/* public/backtest_results.json                                        */
/* ------------------------------------------------------------------ */

export interface QuartileRow {
  label: string;
  mean_wins: number;
  teams: number;
}

export interface SeasonWinRateRow {
  season: number;
  win_rate: number;
  games: number;
}

export interface ReturningProductionBacktest {
  methodology: string;
  correlation: number;
  quartiles: QuartileRow[];
}

export interface StandardVsPassingDownsBacktest {
  methodology: string;
  games_analyzed: number;
  win_rate: number;
  standard_downs_win_rate: number;
  by_season: SeasonWinRateRow[];
}

export interface EfficiencyBacktest {
  methodology: string;
  games_analyzed: number;
  win_rate: number;
  by_season: SeasonWinRateRow[];
}

export interface PowerSuccessBacktest {
  methodology: string;
  games_analyzed: number;
  win_rate: number;
  by_season: SeasonWinRateRow[];
}

export interface ExplosivenessBacktest {
  methodology: string;
  games_analyzed: number;
  win_rate: number;
  by_season: SeasonWinRateRow[];
}

export interface CrosstabBucket {
  games: number;
  win_rate: number;
}

export interface EfficiencyVsExplosivenessCrosstab {
  won_both: CrosstabBucket;
  efficiency_only: CrosstabBucket;
  explosiveness_only: CrosstabBucket;
  won_neither: CrosstabBucket;
}

export interface FiveFactorTeamResult {
  win_rate: number;
  games: number;
  by_season: SeasonWinRateRow[];
}

export interface FiveFactorResult {
  methodology: string;
  georgia: FiveFactorTeamResult;
  alabama: FiveFactorTeamResult;
  combined: FiveFactorTeamResult;
}

export interface FiveFactorsUgaBamaBacktest {
  seasons: number[];
  teams: string[];
  factors: {
    efficiency: FiveFactorResult;
    explosiveness: FiveFactorResult;
    field_position: FiveFactorResult;
    finishing_drives: FiveFactorResult;
    turnovers: FiveFactorResult;
  };
}

export interface BacktestResults {
  generated_at: string;
  seasons: number[];
  returning_production: ReturningProductionBacktest;
  standard_vs_passing_downs: StandardVsPassingDownsBacktest;
  efficiency: EfficiencyBacktest;
  power_success: PowerSuccessBacktest;
  explosiveness: ExplosivenessBacktest;
  efficiency_vs_explosiveness_crosstab: EfficiencyVsExplosivenessCrosstab;
  five_factors_uga_bama: FiveFactorsUgaBamaBacktest;
}
