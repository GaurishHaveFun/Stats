"use client";

import type { FiveFactorsUgaBamaBacktest, TeamStatsPayload } from "@/lib/types";

interface FiveFactorsCompareProps {
  georgia: TeamStatsPayload | null;
  alabama: TeamStatsPayload | null;
  loading: boolean;
  error: string | null;
  year: number;
  backtest: FiveFactorsUgaBamaBacktest | null;
}

type Direction = "higher" | "lower";

interface FactorDef {
  key: keyof FiveFactorsUgaBamaBacktest["factors"];
  label: string;
  explanation: string;
  direction: Direction;
  getValue: (data: TeamStatsPayload) => number | null;
  format: (value: number) => string;
}

const FACTORS: FactorDef[] = [
  {
    key: "efficiency",
    label: "Efficiency",
    explanation: "Overall offensive success rate — staying on schedule.",
    direction: "higher",
    getValue: (data) => data.efficiency.successRate,
    format: (v) => `${(v * 100).toFixed(1)}%`,
  },
  {
    key: "explosiveness",
    label: "Explosiveness",
    explanation: "IsoPPP — points added per successful play.",
    direction: "higher",
    getValue: (data) => data.explosiveness.explosiveness,
    format: (v) => v.toFixed(2),
  },
  {
    key: "field_position",
    label: "Field Position",
    explanation: "Average starting field position (yards to the opponent's goal). Lower is better.",
    direction: "lower",
    getValue: (data) => data.fieldPosition.averageStart,
    format: (v) => `${v.toFixed(1)} yds to goal`,
  },
  {
    key: "finishing_drives",
    label: "Finishing Drives",
    explanation: "Points scored per trip inside scoring range.",
    direction: "higher",
    getValue: (data) => data.finishingDrives.pointsPerOpportunity,
    format: (v) => `${v.toFixed(2)} pts/opp`,
  },
  {
    key: "turnovers",
    label: "Turnover Margin",
    explanation: "Takeaways minus giveaways — season total.",
    direction: "higher",
    getValue: (data) => data.turnovers.margin,
    format: (v) => (v > 0 ? `+${v.toFixed(0)}` : v.toFixed(0)),
  },
];

function pctWinRate(value: number | null | undefined) {
  if (typeof value !== "number") return "—";
  return `${(value * 100).toFixed(0)}%`;
}

function isBetter(direction: Direction, value: number, other: number) {
  if (value === other) return false;
  return direction === "higher" ? value > other : value < other;
}

function ValueCell({
  label,
  value,
  bold,
}: {
  label: string;
  value: string | null;
  bold: boolean;
}) {
  return (
    <div className="flex flex-col items-center">
      <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
        {label}
      </span>
      <span
        className={`tabular-nums ${bold ? "font-semibold text-[var(--accent-gold)]" : "text-[var(--foreground)]"}`}
      >
        {value ?? "—"}
      </span>
    </div>
  );
}

export default function FiveFactorsCompare({
  georgia,
  alabama,
  loading,
  error,
  year,
  backtest,
}: FiveFactorsCompareProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold text-[var(--foreground)]">
          Five Factors: Georgia vs. Alabama ({year})
        </h2>
        {backtest ? (
          <span className="text-[11px] text-[var(--text-muted)]">
            Seasons {backtest.seasons.join(", ")}
          </span>
        ) : null}
      </div>

      {error ? (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-4 text-sm text-[var(--text-secondary)]">
          Could not load comparison data: {error}
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] text-left text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              <th className="px-4 py-3 font-medium">Factor</th>
              <th className="px-4 py-3 text-center font-medium">Georgia ({year})</th>
              <th className="px-4 py-3 text-center font-medium">Alabama ({year})</th>
              <th className="px-4 py-3 text-center font-medium">
                Georgia win rate when ahead
              </th>
              <th className="px-4 py-3 text-center font-medium">
                Alabama win rate when ahead
              </th>
            </tr>
          </thead>
          <tbody>
            {FACTORS.map((factor) => {
              const ugaValue =
                !loading && georgia ? factor.getValue(georgia) : null;
              const bamaValue =
                !loading && alabama ? factor.getValue(alabama) : null;

              const ugaFormatted = typeof ugaValue === "number" ? factor.format(ugaValue) : null;
              const bamaFormatted =
                typeof bamaValue === "number" ? factor.format(bamaValue) : null;

              const ugaBetter =
                typeof ugaValue === "number" && typeof bamaValue === "number"
                  ? isBetter(factor.direction, ugaValue, bamaValue)
                  : false;
              const bamaBetter =
                typeof ugaValue === "number" && typeof bamaValue === "number"
                  ? isBetter(factor.direction, bamaValue, ugaValue)
                  : false;

              const factorBacktest = backtest?.factors[factor.key] ?? null;

              return (
                <tr key={factor.key} className="border-b border-[var(--border)] last:border-0">
                  <td className="px-4 py-3 align-top">
                    <div className="font-medium text-[var(--foreground)]">{factor.label}</div>
                    <div className="mt-0.5 max-w-[220px] text-xs text-[var(--text-muted)]">
                      {factor.explanation}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center align-top">
                    {loading ? (
                      <div className="mx-auto h-4 w-14 animate-pulse rounded bg-[var(--surface-2)]" />
                    ) : (
                      <ValueCell label="Georgia" value={ugaFormatted} bold={ugaBetter} />
                    )}
                  </td>
                  <td className="px-4 py-3 text-center align-top">
                    {loading ? (
                      <div className="mx-auto h-4 w-14 animate-pulse rounded bg-[var(--surface-2)]" />
                    ) : (
                      <ValueCell label="Alabama" value={bamaFormatted} bold={bamaBetter} />
                    )}
                  </td>
                  <td className="px-4 py-3 text-center align-top tabular-nums text-[var(--foreground)]">
                    {factorBacktest
                      ? `${pctWinRate(factorBacktest.georgia.win_rate)} (n=${factorBacktest.georgia.games})`
                      : "—"}
                  </td>
                  <td className="px-4 py-3 text-center align-top tabular-nums text-[var(--foreground)]">
                    {factorBacktest
                      ? `${pctWinRate(factorBacktest.alabama.win_rate)} (n=${factorBacktest.alabama.games})`
                      : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {!backtest ? (
        <p className="text-xs text-[var(--text-muted)]">
          Backtest win-rate-when-ahead figures are not available yet.
        </p>
      ) : null}
    </div>
  );
}
