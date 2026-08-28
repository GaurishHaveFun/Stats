import Dashboard from "@/components/Dashboard";
import { readBacktestResults } from "@/lib/backtest";
import { getFbsTeams } from "@/lib/cfbd";

export const dynamic = "force-dynamic";

const DEFAULT_TEAM = "Georgia";
const DEFAULT_YEAR = 2025;
const MIN_YEAR = 2021;
const MAX_YEAR = 2026;

export default async function Page({ searchParams }: PageProps<"/">) {
  const params = await searchParams;

  const rawTeam = Array.isArray(params.team) ? params.team[0] : params.team;
  const rawYear = Array.isArray(params.year) ? params.year[0] : params.year;

  const team = rawTeam?.trim() || DEFAULT_TEAM;
  const parsedYear = Number(rawYear);
  const year =
    Number.isInteger(parsedYear) && parsedYear >= MIN_YEAR && parsedYear <= MAX_YEAR
      ? parsedYear
      : DEFAULT_YEAR;

  const [teams, backtest] = await Promise.all([
    getFbsTeams(year)
      .then((rows) => rows.map((row) => row.school).filter(Boolean).sort())
      .catch(() => [] as string[]),
    Promise.resolve(readBacktestResults()),
  ]);

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-10">
      <header className="mb-8">
        <h1 className="text-2xl font-semibold text-[var(--foreground)]">
          Does this stat actually predict winning?
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
          Three advanced college football stats for a team-season, each paired with a
          backtest across recent seasons so you can see whether it holds up.
        </p>
      </header>

      <Dashboard teams={teams} team={team} year={year} backtest={backtest} />
    </main>
  );
}
