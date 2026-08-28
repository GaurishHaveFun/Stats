"use client";

import { useEffect, useState } from "react";

import type { EvidencePanelProps } from "@/components/EvidencePanel";
import StatTile from "@/components/StatTile";
import TeamSelector from "@/components/TeamSelector";
import type { BacktestResults, TeamStatsPayload } from "@/lib/types";

interface DashboardProps {
  teams: string[];
  team: string;
  year: number;
  backtest: BacktestResults | null;
}

function pct(value: number | null | undefined, digits = 1) {
  if (typeof value !== "number") return null;
  return `${(value * 100).toFixed(digits)}%`;
}

export default function Dashboard({ teams, team, year, backtest }: DashboardProps) {
  const requestKey = `${team}|${year}`;
  const [result, setResult] = useState<{
    key: string;
    data: TeamStatsPayload | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const key = `${team}|${year}`;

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

  const downsEvidence: EvidencePanelProps | null = backtest
    ? {
        headlineValue: pct(backtest.standard_vs_passing_downs.win_rate, 0) ?? "—",
        headlineCaption:
          "Win rate for the team with the better passing-downs success rate.",
        methodology: backtest.standard_vs_passing_downs.methodology,
        bars: backtest.standard_vs_passing_downs.by_season.map((row) => ({
          label: String(row.season),
          value: row.win_rate,
          n: row.games,
        })),
        barsCaption: "Win rate by season (stability check)",
        format: "percent",
        baseline: {
          label: "vs standard downs",
          value: pct(backtest.standard_vs_passing_downs.standard_downs_win_rate, 0) ?? "—",
        },
        footnote: `${backtest.standard_vs_passing_downs.games_analyzed.toLocaleString()} games analyzed`,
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

  return (
    <div className="space-y-6">
      <TeamSelector teams={teams} team={team} year={year} />

      {error ? (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-4 text-sm text-[var(--text-secondary)]">
          Could not load stats for {team} ({year}): {error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-4">
        <StatTile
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

        <StatTile
          title="Passing-downs success rate"
          explanation="How often the offense stays on schedule in obvious passing situations — the downs where drives are actually won or lost."
          value={loading ? null : pct(data?.passingDowns.successRate)}
          valueCaption={
            loading
              ? undefined
              : data?.passingDowns.successRate !== null
                ? `Standard downs: ${pct(data?.passingDowns.standardDownsSuccessRate) ?? "—"}`
                : (emptySeason ?? "No season figure yet")
          }
          rank={data?.passingDowns.rank ?? null}
          series={data?.passingDowns.series ?? []}
          seriesFormat="percent"
          loading={loading}
          emptyMessage={emptySeason ?? "No per-game data yet"}
          evidence={downsEvidence}
          showGameTable
          accent="gold"
        />

        <StatTile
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
                ? undefined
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
      </div>

      {!loading && data ? (
        <p className="text-xs text-[var(--text-muted)]">
          {data.team} · {data.year} · {data.gamesPlayed} completed regular-season game
          {data.gamesPlayed === 1 ? "" : "s"}. Click a tile to see whether the stat
          actually predicts winning.
        </p>
      ) : null}
    </div>
  );
}
