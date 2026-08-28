"use client";

import { useRouter, useSearchParams } from "next/navigation";

export const SEASONS = [2021, 2022, 2023, 2024, 2025, 2026];

interface TeamSelectorProps {
  team: string;
  year: number;
}

/** The dashboard is locked to a single team; this control only lets the
 * viewer change the season. */
export default function TeamSelector({ team, year }: TeamSelectorProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function pushYear(nextYear: number) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("year", String(nextYear));
    router.push(`/?${params.toString()}`);
  }

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div>
        <span className="block text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
          Team
        </span>
        <div className="mt-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-medium text-[var(--foreground)]">
          {team}
        </div>
      </div>

      <div>
        <label
          htmlFor="season-select"
          className="block text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]"
        >
          Season
        </label>
        <select
          id="season-select"
          value={year}
          onChange={(event) => pushYear(Number(event.target.value))}
          className="mt-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:border-[var(--series-1)]"
        >
          {SEASONS.map((season) => (
            <option key={season} value={season}>
              {season}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
