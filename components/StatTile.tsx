"use client";

import { useState, type MouseEvent } from "react";

import EvidencePanel, { type EvidencePanelProps } from "@/components/EvidencePanel";
import GameTrendChart from "@/components/GameTrendChart";
import Modal from "@/components/Modal";
import PlayerLeaderboard from "@/components/PlayerLeaderboard";
import Sparkline from "@/components/Sparkline";
import type { PlayerHighlight, PlayerLeaderboardEntry, RankInfo, SeriesPoint } from "@/lib/types";

export type StatTileAccent = "gold" | "cyan";

export interface StatTileProps {
  title: string;
  /** Team name, used to caption the per-game chart (e.g. "Georgia's value in each game"). */
  team: string;
  /** One-line plain-English explanation, shown when expanded. */
  explanation: string;
  /** Big formatted current value, or null when unavailable. */
  value: string | null;
  valueCaption?: string;
  rank?: RankInfo | null;
  series: SeriesPoint[];
  seriesFormat: "percent" | "count" | "number";
  /** Lower values are better. */
  inverted?: boolean;
  loading?: boolean;
  /** Shown instead of chart/table when there is no per-game data. */
  emptyMessage?: string | null;
  evidence: EvidencePanelProps | null;
  /** Render the per-game table when expanded. */
  showGameTable?: boolean;
  /** This tile's accent identity — drives sparkline color, expand icon, and rank badge tint. */
  accent: StatTileAccent;
  /** The player who led this stat this season, if CFBD has a per-player equivalent for it. */
  playerHighlight?: PlayerHighlight | null;
  /** Top-N players leaderboard for this stat, shown as a scrollable chart in the modal. */
  playerLeaderboard?: PlayerLeaderboardEntry[];
}

const ACCENT_VAR: Record<StatTileAccent, string> = {
  gold: "var(--accent-gold)",
  cyan: "var(--accent-cyan)",
};

function ordinal(n: number) {
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

function formatHighlightValue(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function formatSeriesValue(value: number, format: "percent" | "count" | "number") {
  if (format === "percent") return `${(value * 100).toFixed(1)}%`;
  if (format === "number") return value.toFixed(2);
  return String(value);
}

function Skeleton() {
  return (
    <div className="animate-pulse space-y-3">
      <div className="h-3 w-28 rounded bg-[var(--surface-2)]" />
      <div className="h-9 w-24 rounded bg-[var(--surface-2)]" />
      <div className="h-4 w-20 rounded bg-[var(--surface-2)]" />
      <div className="h-11 w-full rounded bg-[var(--surface-2)]" />
    </div>
  );
}

function ExpandIcon({
  accent,
  onClick,
}: {
  accent: StatTileAccent;
  onClick: (event: MouseEvent) => void;
}) {
  const color = ACCENT_VAR[accent];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Expand for evidence"
      className="flex h-[26px] w-[26px] shrink-0 cursor-pointer items-center justify-center rounded-lg"
      style={{
        border: `1px solid color-mix(in oklab, ${color} 45%, var(--border))`,
        background: `color-mix(in oklab, ${color} 10%, var(--surface))`,
      }}
    >
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth="2.4"
        strokeLinecap="round"
      >
        <path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3" />
      </svg>
    </button>
  );
}

export default function StatTile({
  title,
  team,
  explanation,
  value,
  valueCaption,
  rank,
  series,
  seriesFormat,
  inverted = false,
  loading = false,
  emptyMessage = null,
  evidence,
  showGameTable = false,
  accent,
  playerHighlight = null,
  playerLeaderboard = [],
}: StatTileProps) {
  const [open, setOpen] = useState(false);

  const hasSeries = series.length > 0;
  const percentile = rank ? Math.round(rank.percentile) : null;
  const accentColor = ACCENT_VAR[accent];
  const aboveAverage = percentile !== null && percentile >= 50;

  return (
    <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
      {loading ? (
        <Skeleton />
      ) : (
        <>
          <div
            className="cursor-pointer"
            onClick={() => setOpen(true)}
            role="button"
            tabIndex={0}
            aria-haspopup="dialog"
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setOpen(true);
              }
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-sm font-semibold text-[var(--foreground)]">{title}</h2>
              <ExpandIcon
                accent={accent}
                onClick={(event) => {
                  event.stopPropagation();
                  setOpen(true);
                }}
              />
            </div>

            <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1.5">
              <span className="text-4xl font-semibold tabular-nums text-[var(--foreground)]">
                {value ?? "—"}
              </span>
              {rank ? (
                <span
                  className="rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums whitespace-nowrap"
                  style={
                    aboveAverage
                      ? {
                          background: `color-mix(in oklab, ${accentColor} 22%, var(--surface-2))`,
                          color: accentColor,
                        }
                      : {
                          background: "var(--surface-2)",
                          color: "var(--text-muted)",
                        }
                  }
                >
                  #{rank.rank} of {rank.total} · {ordinal(percentile ?? 0)} pct
                </span>
              ) : null}
            </div>
            {valueCaption ? (
              <div className="mt-1 text-xs text-[var(--text-muted)]">{valueCaption}</div>
            ) : null}
            {playerHighlight ? (
              <div className="mt-1 text-xs text-[var(--text-muted)]">
                🏈 {playerHighlight.player} · {formatHighlightValue(playerHighlight.value)}{" "}
                {playerHighlight.metricLabel}
              </div>
            ) : null}

            <div className="mt-3">
              {hasSeries ? (
                <Sparkline
                  data={series.map((point) => point.value)}
                  inverted={inverted}
                  color={accentColor}
                  ariaLabel={`${title} by game`}
                />
              ) : (
                <div className="flex h-11 items-center text-xs text-[var(--text-muted)]">
                  {emptyMessage ?? "No per-game trend for this stat"}
                </div>
              )}
            </div>
          </div>

          <Modal
            open={open}
            onClose={() => setOpen(false)}
            title={
              <div className="flex items-center gap-2.5">
                <h2 className="text-[19px] font-semibold text-[var(--foreground)]">{title}</h2>
              </div>
            }
          >
            <div className="space-y-4">
              <p className="text-sm text-[var(--text-secondary)]">{explanation}</p>

              {playerHighlight ? (
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3">
                  <div className="text-xs font-medium text-[var(--text-muted)]">
                    {team}&apos;s leader this season
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[var(--foreground)]">
                    {playerHighlight.player}
                    {playerHighlight.position ? ` · ${playerHighlight.position}` : ""} —{" "}
                    {formatHighlightValue(playerHighlight.value)} {playerHighlight.metricLabel}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">{playerHighlight.detail}</p>
                </div>
              ) : null}

              {playerLeaderboard.length > 0 ? (
                <PlayerLeaderboard
                  title={`Top ${playerLeaderboard.length} players`}
                  entries={playerLeaderboard}
                  valueLabel={playerHighlight?.metricLabel ?? ""}
                  accentColor={accentColor}
                />
              ) : null}

              {evidence ? (
                <EvidencePanel {...evidence} />
              ) : (
                <p className="text-xs text-[var(--text-muted)]">
                  Backtest results are not available yet.
                </p>
              )}

              {showGameTable ? (
                hasSeries ? (
                  <div>
                    <div className="text-xs font-medium text-[var(--text-secondary)]">
                      {team}, by game ({series.length})
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      Each point is {team}&apos;s own {title.toLowerCase()} in that one game —
                      not the season average shown above, and not an opponent comparison.
                    </p>
                    <div className="mt-2">
                      <GameTrendChart series={series} color={accentColor} format={seriesFormat} />
                    </div>
                    <div className="mt-2 max-h-56 overflow-y-auto rounded-lg border border-[var(--border)]">
                      <table className="w-full text-left text-xs">
                        <thead className="sticky top-0 bg-[var(--surface-2)] text-[var(--text-muted)]">
                          <tr>
                            <th className="px-3 py-2 font-medium">Wk</th>
                            <th className="px-3 py-2 font-medium">Opponent</th>
                            <th className="px-3 py-2 text-right font-medium">Value</th>
                          </tr>
                        </thead>
                        <tbody>
                          {series.map((point) => (
                            <tr
                              key={`${point.week}-${point.opponent ?? "?"}`}
                              className="border-t border-[var(--border)]"
                            >
                              <td className="px-3 py-2 tabular-nums text-[var(--text-muted)]">
                                {point.week}
                              </td>
                              <td className="px-3 py-2 text-[var(--text-secondary)]">
                                {point.opponent ?? "—"}
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums text-[var(--foreground)]">
                                {formatSeriesValue(point.value, seriesFormat)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">
                    {emptyMessage ?? "No per-game data available."}
                  </p>
                )
              ) : null}
            </div>
          </Modal>
        </>
      )}
    </section>
  );
}
