import type { PlayerLeaderboardEntry } from "@/lib/types";

interface PlayerLeaderboardProps {
  title: string;
  entries: PlayerLeaderboardEntry[];
  valueLabel: string;
  accentColor: string;
}

/** Horizontal bar list, scrollable past a handful of rows — simpler and more
 * legible for a ranked top-N than a recharts bar chart at this width. */
export default function PlayerLeaderboard({
  title,
  entries,
  valueLabel,
  accentColor,
}: PlayerLeaderboardProps) {
  if (!entries.length) return null;

  const max = Math.max(...entries.map((e) => e.value));

  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-4">
      <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
        {title}
      </div>
      <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
        {entries.map((entry, index) => (
          <div key={entry.player} className="flex items-center gap-2 text-xs">
            <span className="w-4 shrink-0 text-right tabular-nums text-[var(--text-muted)]">
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[var(--foreground)]">
                  {entry.player}
                  {entry.position ? (
                    <span className="text-[var(--text-muted)]"> · {entry.position}</span>
                  ) : null}
                </span>
                <span className="shrink-0 tabular-nums font-medium text-[var(--foreground)]">
                  {entry.value.toFixed(2)} {valueLabel}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-[var(--surface)]">
                <div
                  className="h-1.5 rounded-full"
                  style={{
                    width: `${max > 0 ? Math.max((entry.value / max) * 100, 4) : 0}%`,
                    background: accentColor,
                  }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
