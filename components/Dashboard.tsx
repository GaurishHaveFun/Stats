"use client";

import { useEffect, useRef, useState } from "react";

import CompareToggle from "@/components/CompareToggle";
import type { EvidencePanelProps } from "@/components/EvidencePanel";
import FiveFactorsCompare from "@/components/FiveFactorsCompare";
import StatTile from "@/components/StatTile";
import TeamSelector from "@/components/TeamSelector";
import { COMPARE_TEAMS } from "@/lib/constants";
import type { BacktestResults, TeamStatsPayload } from "@/lib/types";

interface DashboardResult {
  key: string;
  data: TeamStatsPayload | null;
  error: string | null;
}

interface CompareResult {
  key: string;
  georgia: TeamStatsPayload | null;
  alabama: TeamStatsPayload | null;
  error: string | null;
}

interface DashboardProps {
  team: string;
  year: number;
  backtest: BacktestResults | null;
  /** Server-fetched payload for the initial team/year, so first paint
   * doesn't wait on a client-side fetch. Only consumed on mount, when its
   * key matches the initial team/year — later team/year changes always go
   * through the normal client fetch below. */
  initialData?: DashboardResult;
  /** Same idea, for the Compare view: both COMPARE_TEAMS are prefetched
   * server-side alongside initialData, so the first click on Compare is
   * instant instead of firing two fresh fetches (one of which — Georgia —
   * duplicates initialData anyway, since the page is locked to Georgia).
   * Only consumed on the first effect run where compareOn is true and its
   * key matches the current year — a later year change fetches fresh. */
  initialCompareData?: CompareResult;
}

function pct(value: number | null | undefined, digits = 1) {
  if (typeof value !== "number") return null;
  return `${(value * 100).toFixed(digits)}%`;
}

function num(value: number | null | undefined, digits = 1) {
  if (typeof value !== "number") return null;
  return value.toFixed(digits);
}

function signed(value: number | null | undefined) {
  if (typeof value !== "number") return null;
  return value > 0 ? `+${value.toFixed(0)}` : value.toFixed(0);
}

/** Convert "yards from the opponent's goal" into the yard-line shorthand
 * broadcasts use (e.g. 70.7 -> "own 29"), so it reads as a starting spot
 * on the field rather than a distance covered. */
function yardLine(yardsToGoal: number | null | undefined) {
  if (typeof yardsToGoal !== "number") return null;
  const fromOwnGoal = 100 - yardsToGoal;
  return fromOwnGoal <= 50
    ? `own ${fromOwnGoal.toFixed(0)}`
    : `opp ${(100 - fromOwnGoal).toFixed(0)}`;
}

export default function Dashboard({
  team,
  year,
  backtest,
  initialData,
  initialCompareData,
}: DashboardProps) {
  const requestKey = `${team}|${year}`;
  const [result, setResult] = useState<DashboardResult | null>(initialData ?? null);
  const initialDataConsumed = useRef(false);

  useEffect(() => {
    const key = `${team}|${year}`;

    // The first effect run reuses the server-fetched initialData instead of
    // re-issuing the same request from the browser, as long as it's for the
    // team/year this render actually needs.
    if (!initialDataConsumed.current) {
      initialDataConsumed.current = true;
      if (initialData?.key === key) return;
    }

    const controller = new AbortController();

    fetch(`/api/team-stats?team=${encodeURIComponent(team)}&year=${year}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        return (await res.json()) as TeamStatsPayload;
      })
      .then((payload) => setResult({ key, data: payload, error: null }))
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setResult({
          key,
          data: null,
          error: err instanceof Error ? err.message : "Failed to load stats",
        });
      });

    return () => controller.abort();
  }, [team, year]);

  const [compareOn, setCompareOn] = useState(false);
  const [compareResult, setCompareResult] = useState<CompareResult | null>(
    initialCompareData ?? null,
  );
  const initialCompareDataConsumed = useRef(false);

  useEffect(() => {
    if (!compareOn) return;

    const key = `compare|${year}`;

    // Already loaded (or in flight) for this year — `result` is a
    // dependency below so this effect re-runs whenever the main fetch
    // resolves, but once compareResult is settled for `key` there's nothing
    // left to do.
    if (compareResult?.key === key) return;

    // The first time Compare is switched on, reuse the server-fetched
    // initialCompareData instead of re-fetching both teams — this also
    // avoids re-fetching Georgia a second time, since the page is locked to
    // Georgia and `result` above already has it.
    if (!initialCompareDataConsumed.current) {
      initialCompareDataConsumed.current = true;
      if (initialCompareData?.key === key) return;
    }

    const controller = new AbortController();

    async function fetchTeam(teamName: string): Promise<TeamStatsPayload> {
      const res = await fetch(
        `/api/team-stats?team=${encodeURIComponent(teamName)}&year=${year}`,
        { signal: controller.signal },
      );
      if (!res.ok) throw new Error(`Request failed (${res.status}) for ${teamName}`);
      return (await res.json()) as TeamStatsPayload;
    }

    // Georgia's data for this year is already in `result` (either from
    // initialData or a prior client fetch) — reuse it instead of issuing a
    // duplicate request for a team/year we've already loaded.
    const georgiaPromise: Promise<TeamStatsPayload> =
      team === COMPARE_TEAMS[0] && result?.key === `${COMPARE_TEAMS[0]}|${year}` && result.data
        ? Promise.resolve(result.data)
        : fetchTeam(COMPARE_TEAMS[0]);

    Promise.all([georgiaPromise, fetchTeam(COMPARE_TEAMS[1])])
      .then(([georgiaData, alabamaData]) => {
        setCompareResult({ key, georgia: georgiaData, alabama: alabamaData, error: null });
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setCompareResult({
          key,
          georgia: null,
          alabama: null,
          error: err instanceof Error ? err.message : "Failed to load comparison stats",
        });
      });

    return () => controller.abort();
  }, [compareOn, year, team, result, compareResult]);

  const compareRequestKey = `compare|${year}`;
  const compareLoading = compareOn && compareResult?.key !== compareRequestKey;
  const compareData = compareLoading ? null : compareResult;

  // Stale results (a previous team/year) count as loading.
  const loading = result?.key !== requestKey;
  const data = loading ? null : (result?.data ?? null);
  const error = loading ? null : (result?.error ?? null);

  const emptySeason = data && data.gamesPlayed === 0 ? `No games played yet in ${year}` : null;

  const returningEvidence: EvidencePanelProps | null = backtest
    ? {
        headlineValue: `r = ${backtest.returning_production.correlation.toFixed(2)}`,
        headlineCaption:
          "Correlation between preseason returning production and end-of-season wins.",
        methodology: backtest.returning_production.methodology,
        bars: backtest.returning_production.quartiles.map((q) => ({
          label: q.label,
          value: q.mean_wins,
          n: q.teams,
        })),
        barsCaption: "Mean wins by returning-production quartile",
        format: "number",
        footnote: `Seasons ${backtest.seasons.join(", ")} · generated ${backtest.generated_at.slice(0, 10)}`,
        barColor: "var(--accent-gold)",
      }
    : null;

  const efficiencyEvidence: EvidencePanelProps | null = backtest
    ? {
        headlineValue: pct(backtest.efficiency.win_rate, 0) ?? "—",
        headlineCaption:
          "Win rate for the team with the higher overall offensive success rate.",
        methodology: backtest.efficiency.methodology,
        bars: backtest.efficiency.by_season.map((row) => ({
          label: String(row.season),
          value: row.win_rate,
          n: row.games,
        })),
        barsCaption: "Win rate by season (stability check)",
        format: "percent",
        baseline: {
          label: "vs passing-downs only",
          value: pct(backtest.standard_vs_passing_downs.win_rate, 0) ?? "—",
        },
        footnote: `${backtest.efficiency.games_analyzed.toLocaleString()} games analyzed`,
        barColor: "var(--accent-gold)",
        referenceLine: { value: 0.5, label: "50%" },
      }
    : null;

  const powerSuccessEvidence: EvidencePanelProps | null = backtest
    ? {
        headlineValue: pct(backtest.power_success.win_rate, 0) ?? "—",
        headlineCaption:
          "Win rate for the team with the better short-yardage (power success) conversion rate.",
        methodology: backtest.power_success.methodology,
        bars: backtest.power_success.by_season.map((row) => ({
          label: String(row.season),
          value: row.win_rate,
          n: row.games,
        })),
        barsCaption: "Win rate by season (stability check)",
        format: "percent",
        footnote: `${backtest.power_success.games_analyzed.toLocaleString()} games analyzed`,
        barColor: "var(--accent-gold)",
        referenceLine: { value: 0.5, label: "50%" },
      }
    : null;

  const explosivenessEvidence: EvidencePanelProps | null = backtest
    ? {
        headlineValue: pct(backtest.explosiveness.win_rate, 0) ?? "—",
        headlineCaption:
          "Win rate for the team with the higher offensive explosiveness (IsoPPP).",
        methodology: backtest.explosiveness.methodology,
        bars: backtest.explosiveness.by_season.map((row) => ({
          label: String(row.season),
          value: row.win_rate,
          n: row.games,
        })),
        barsCaption: "Win rate by season (stability check)",
        format: "percent",
        footnote: `${backtest.explosiveness.games_analyzed.toLocaleString()} games analyzed`,
        barColor: "var(--accent-cyan)",
        referenceLine: { value: 0.5, label: "50%" },
        secondary: {
          caption: "Efficiency vs. explosiveness: which one actually wins games?",
          format: "percent",
          quadrant: {
            wonBoth: {
              games: backtest.efficiency_vs_explosiveness_crosstab.won_both.games,
              winRate: backtest.efficiency_vs_explosiveness_crosstab.won_both.win_rate,
            },
            efficiencyOnly: {
              games: backtest.efficiency_vs_explosiveness_crosstab.efficiency_only.games,
              winRate: backtest.efficiency_vs_explosiveness_crosstab.efficiency_only.win_rate,
            },
            explosivenessOnly: {
              games: backtest.efficiency_vs_explosiveness_crosstab.explosiveness_only.games,
              winRate: backtest.efficiency_vs_explosiveness_crosstab.explosiveness_only.win_rate,
            },
            wonNeither: {
              games: backtest.efficiency_vs_explosiveness_crosstab.won_neither.games,
              winRate: backtest.efficiency_vs_explosiveness_crosstab.won_neither.win_rate,
            },
          },
          bars: [
            {
              label: "Won both",
              value: backtest.efficiency_vs_explosiveness_crosstab.won_both.win_rate,
              n: backtest.efficiency_vs_explosiveness_crosstab.won_both.games,
              color: "url(#miniBarWonBothGrad)",
            },
            {
              label: "Efficiency only",
              value: backtest.efficiency_vs_explosiveness_crosstab.efficiency_only.win_rate,
              n: backtest.efficiency_vs_explosiveness_crosstab.efficiency_only.games,
              color: "var(--accent-gold)",
            },
            {
              label: "Explosiveness only",
              value: backtest.efficiency_vs_explosiveness_crosstab.explosiveness_only.win_rate,
              n: backtest.efficiency_vs_explosiveness_crosstab.explosiveness_only.games,
              color: "var(--accent-cyan)",
            },
            {
              label: "Won neither",
              value: backtest.efficiency_vs_explosiveness_crosstab.won_neither.win_rate,
              n: backtest.efficiency_vs_explosiveness_crosstab.won_neither.games,
              dashed: true,
            },
          ],
          note: "Each team, each game, classified by whether it had the better success rate (\"efficiency\") and/or the better explosiveness than its opponent. Efficiency-only teams beating explosiveness-only teams this decisively supports the now-common revision of Bill Connelly's original Five Factors work: efficiency predicts winning far better than explosiveness does.",
        },
      }
    : null;

  const fiveFactors = backtest?.five_factors_uga_bama ?? null;

  const fieldPositionEvidence: EvidencePanelProps | null = fiveFactors
    ? {
        headlineValue: pct(fiveFactors.factors.field_position.georgia.win_rate, 0) ?? "—",
        headlineCaption:
          "How often Georgia won when it had the better (lower) average starting field position than its opponent.",
        methodology: fiveFactors.factors.field_position.methodology,
        bars: fiveFactors.factors.field_position.georgia.by_season.map((row) => ({
          label: String(row.season),
          value: row.win_rate,
          n: row.games,
        })),
        barsCaption: "Georgia's win rate by season (stability check)",
        format: "percent",
        footnote: `${fiveFactors.factors.field_position.georgia.games} Georgia games analyzed, ${fiveFactors.seasons.join("-")}`,
        barColor: "var(--accent-gold)",
        referenceLine: { value: 0.5, label: "50%" },
      }
    : null;

  const finishingDrivesEvidence: EvidencePanelProps | null = fiveFactors
    ? {
        headlineValue: pct(fiveFactors.factors.finishing_drives.georgia.win_rate, 0) ?? "—",
        headlineCaption:
          "How often Georgia won when it scored more points per trip inside scoring range than its opponent.",
        methodology: fiveFactors.factors.finishing_drives.methodology,
        bars: fiveFactors.factors.finishing_drives.georgia.by_season.map((row) => ({
          label: String(row.season),
          value: row.win_rate,
          n: row.games,
        })),
        barsCaption: "Georgia's win rate by season (stability check)",
        format: "percent",
        footnote: `${fiveFactors.factors.finishing_drives.georgia.games} Georgia games analyzed, ${fiveFactors.seasons.join("-")}`,
        barColor: "var(--accent-gold)",
        referenceLine: { value: 0.5, label: "50%" },
      }
    : null;

  const turnoversEvidence: EvidencePanelProps | null = fiveFactors
    ? {
        headlineValue: pct(fiveFactors.factors.turnovers.georgia.win_rate, 0) ?? "—",
        headlineCaption: "How often Georgia won when it won the turnover battle.",
        methodology: fiveFactors.factors.turnovers.methodology,
        bars: fiveFactors.factors.turnovers.georgia.by_season.map((row) => ({
          label: String(row.season),
          value: row.win_rate,
          n: row.games,
        })),
        barsCaption: "Georgia's win rate by season (stability check)",
        format: "percent",
        footnote: `${fiveFactors.factors.turnovers.georgia.games} Georgia games analyzed, ${fiveFactors.seasons.join("-")} — ties (0 net margin) excluded`,
        barColor: "var(--accent-cyan)",
        referenceLine: { value: 0.5, label: "50%" },
      }
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <TeamSelector team={team} year={year} />
        <CompareToggle active={compareOn} onToggle={() => setCompareOn((v) => !v)} />
      </div>

      {compareOn ? (
        <FiveFactorsCompare
          georgia={compareData?.georgia ?? null}
          alabama={compareData?.alabama ?? null}
          loading={compareLoading}
          error={compareData?.error ?? null}
          year={year}
          backtest={backtest?.five_factors_uga_bama ?? null}
        />
      ) : (
        <>
          {error ? (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-4 text-sm text-[var(--text-secondary)]">
              Could not load stats for {team} ({year}): {error}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-4">
        {/* Tiles are ordered by how strongly each stat's backtest win-rate-when-ahead
            actually predicts winning (highest first): Efficiency 76.1%, Finishing
            Drives 70.6%, Field Position 63.5%, Turnovers 63.2%, Power Success 56.8%,
            Explosiveness 54.0%, then Returning Production (a weak preseason
            correlation, r = 0.13, not a win-rate stat at all). */}
        <StatTile
          team={team}
          title="Efficiency"
          explanation="Efficiency measures how consistently an offense stays on schedule: a play 'succeeds' if it gains enough yardage to keep the drive alive (roughly 50% of the yards needed on 1st down, 70% on 2nd, 100% on 3rd or 4th). This is the overall success rate across all plays; the passing-downs and standard-downs split below shows how that consistency holds up specifically in obvious passing situations (e.g. 3rd-and-long), where the offense has lost the option to run."
          value={loading ? null : pct(data?.efficiency.successRate)}
          valueCaption={
            loading
              ? undefined
              : data?.efficiency.successRate !== null
                ? `Passing downs: ${pct(data?.passingDowns.successRate) ?? "—"} · Standard downs: ${pct(data?.passingDowns.standardDownsSuccessRate) ?? "—"}`
                : (emptySeason ?? "No season figure yet")
          }
          rank={data?.efficiency.rank ?? null}
          series={data?.efficiency.series ?? []}
          seriesFormat="percent"
          loading={loading}
          emptyMessage={emptySeason ?? "No per-game data yet"}
          evidence={efficiencyEvidence}
          showGameTable
          accent="gold"
          playerHighlight={data?.playerHighlights?.efficiency ?? null}
          playerLeaderboard={data?.playerHighlights?.efficiencyLeaderboard ?? []}
        />

        <StatTile
          team={team}
          title="Finishing Drives"
          explanation="Points scored per trip inside the opponent's 40-yard line (a 'scoring opportunity'). Field position and efficiency can get an offense into range, but finishing drives measures whether it actually cashes those trips in for touchdowns instead of settling for field goals or turnovers."
          value={
            loading
              ? null
              : num(data?.finishingDrives.pointsPerOpportunity, 2)
                ? `${num(data?.finishingDrives.pointsPerOpportunity, 2)} pts/opp`
                : null
          }
          valueCaption={
            loading
              ? undefined
              : data?.finishingDrives.scoringOpportunities !== null
                ? `${data?.finishingDrives.scoringOpportunities} scoring opportunities (max 7 pts each) · national avg ${num(data?.finishingDrives.leagueAveragePointsPerOpportunity, 2) ?? "—"}`
                : (emptySeason ?? "No season figure yet")
          }
          rank={data?.finishingDrives.rank ?? null}
          series={data?.finishingDrives.series ?? []}
          seriesFormat="number"
          loading={loading}
          emptyMessage={emptySeason ?? "No per-game data yet"}
          evidence={finishingDrivesEvidence}
          showGameTable
          accent="gold"
        />

        <StatTile
          team={team}
          title="Field Position"
          explanation="Average starting field position per drive, measured as yards from the opponent's goal line — lower means starting closer to the end zone. Along with the other Five Factors (Bill Connelly's framework for what most correlates with winning), it's tracked here because a short field turns an average drive into points."
          value={loading ? null : num(data?.fieldPosition.averageStart) ? `${num(data?.fieldPosition.averageStart)} yds to goal` : null}
          valueCaption={
            loading
              ? undefined
              : data?.fieldPosition.averageStart !== null
                ? `Average drive start: ${yardLine(data?.fieldPosition.averageStart) ?? "—"}-yard line`
                : (emptySeason ?? "No season figure yet")
          }
          rank={data?.fieldPosition.rank ?? null}
          series={data?.fieldPosition.series ?? []}
          seriesFormat="number"
          inverted
          loading={loading}
          emptyMessage={emptySeason ?? "No per-game data yet"}
          evidence={fieldPositionEvidence}
          showGameTable
          accent="gold"
        />

        <StatTile
          team={team}
          title="Turnover Margin"
          explanation="Turnover margin — takeaways forced minus giveaways committed. The most famous of the Five Factors and the most talked-about, but also the least consistent from season to season: turnovers involve more luck (fumble bounces, tipped passes) than the other four factors."
          value={loading ? null : signed(data?.turnovers.margin)}
          valueCaption={
            loading
              ? undefined
              : data?.turnovers.margin !== null
                ? `${data?.turnovers.turnoversForced ?? "—"} takeaways − ${data?.turnovers.turnovers ?? "—"} giveaways · ${
                    (data?.turnovers.margin ?? 0) > 0
                      ? "won"
                      : (data?.turnovers.margin ?? 0) < 0
                        ? "lost"
                        : "even"
                  } the turnover battle`
                : (emptySeason ?? "No season figure yet")
          }
          rank={data?.turnovers.rank ?? null}
          series={data?.turnovers.series ?? []}
          seriesFormat="number"
          loading={loading}
          emptyMessage={emptySeason ?? "No per-game data yet"}
          evidence={turnoversEvidence}
          showGameTable
          accent="cyan"
          playerHighlight={data?.playerHighlights?.turnovers ?? null}
        />

        <StatTile
          team={team}
          title="Power success rate"
          explanation="Share of short-yardage runs (3rd/4th-and-2-or-less, or 1st/2nd-and-goal from the 2) converted into a 1st down or touchdown."
          value={loading ? null : pct(data?.powerSuccess.successRate)}
          valueCaption={
            loading
              ? undefined
              : data?.powerSuccess.successRate !== null
                ? undefined
                : (emptySeason ?? "No season figure yet")
          }
          rank={data?.powerSuccess.rank ?? null}
          series={data?.powerSuccess.series ?? []}
          seriesFormat="percent"
          loading={loading}
          emptyMessage={emptySeason ?? "No per-game data yet"}
          evidence={powerSuccessEvidence}
          showGameTable
          accent="gold"
        />

        <StatTile
          team={team}
          title="Explosiveness (IsoPPP)"
          explanation="Average points added on plays that were already successful — how big a play tends to be, given that it worked, as opposed to how often plays work at all."
          value={
            loading
              ? null
              : typeof data?.explosiveness.explosiveness === "number"
                ? data.explosiveness.explosiveness.toFixed(2)
                : null
          }
          valueCaption={
            loading
              ? undefined
              : data?.explosiveness.explosiveness !== null
                ? `National avg ${num(data?.explosiveness.leagueAverage, 2) ?? "—"} points added per successful play`
                : (emptySeason ?? "No season figure yet")
          }
          rank={data?.explosiveness.rank ?? null}
          series={data?.explosiveness.series ?? []}
          seriesFormat="number"
          loading={loading}
          emptyMessage={emptySeason ?? "No per-game data yet"}
          evidence={explosivenessEvidence}
          showGameTable
          accent="cyan"
        />

        <StatTile
          team={team}
          title="Returning production (PPA%)"
          explanation="Share of last season's per-play value (PPA) returning to the roster — a preseason signal, published before week 1."
          value={loading ? null : pct(data?.returningProduction.percentPPA)}
          valueCaption={
            loading
              ? undefined
              : data?.returningProduction.available
                ? `${year} preseason · passing ${pct(data.returningProduction.percentPassingPPA) ?? "—"} / rushing ${pct(data.returningProduction.percentRushingPPA) ?? "—"}`
                : `No returning-production figures published for ${year}`
          }
          rank={data?.returningProduction.rank ?? null}
          series={[]}
          seriesFormat="percent"
          loading={loading}
          emptyMessage="Season-level stat — no per-game trend"
          evidence={returningEvidence}
          accent="gold"
        />
          </div>

          {!loading && data ? (
            <p className="text-xs text-[var(--text-muted)]">
              {data.team} · {data.year} · {data.gamesPlayed} completed regular-season game
              {data.gamesPlayed === 1 ? "" : "s"}. Click a tile to see whether the stat
              actually predicts winning.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
