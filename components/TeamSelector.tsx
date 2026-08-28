"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

export const SEASONS = [2021, 2022, 2023, 2024, 2025, 2026];

interface TeamSelectorProps {
  teams: string[];
  team: string;
  year: number;
}

export default function TeamSelector({ teams, team, year }: TeamSelectorProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(team);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Adjust derived state during render when the selected team changes
  // (preferred over a setState-in-effect sync).
  const [lastTeam, setLastTeam] = useState(team);
  if (team !== lastTeam) {
    setLastTeam(team);
    setQuery(team);
  }

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const pool = needle
      ? teams.filter((name) => name.toLowerCase().includes(needle))
      : teams;
    return pool.slice(0, 12);
  }, [query, teams]);

  function push(nextTeam: string, nextYear: number) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("team", nextTeam);
    params.set("year", String(nextYear));
    router.push(`/?${params.toString()}`);
  }

  function selectTeam(nextTeam: string) {
    setQuery(nextTeam);
    setOpen(false);
    push(nextTeam, year);
  }

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div ref={containerRef} className="relative w-64">
        <label
          htmlFor="team-search"
          className="block text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]"
        >
          Team
        </label>
        <input
          id="team-search"
          type="text"
          autoComplete="off"
          value={query}
          placeholder="Search FBS teams…"
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              const exact = teams.find(
                (name) => name.toLowerCase() === query.trim().toLowerCase(),
              );
              selectTeam(exact ?? matches[0] ?? query.trim());
            }
            if (event.key === "Escape") setOpen(false);
          }}
          className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:border-[var(--series-1)]"
        />
        {open && matches.length > 0 ? (
          <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--surface)] py-1 shadow-lg">
            {matches.map((name) => (
              <li key={name}>
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectTeam(name)}
                  className={`w-full px-3 py-1.5 text-left text-sm hover:bg-[var(--surface-2)] ${
                    name === team
                      ? "font-semibold text-[var(--series-1)]"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  {name}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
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
          onChange={(event) => push(team, Number(event.target.value))}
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
