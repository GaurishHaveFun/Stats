import Dashboard from "@/components/Dashboard";
import { readBacktestResults } from "@/lib/backtest";
import { getTeamStatsPayload } from "@/lib/team-stats";

export const dynamic = "force-dynamic";

/** This dashboard is locked to Georgia — only the season is selectable. */
const TEAM = "Georgia";
const DEFAULT_YEAR = 2025;
const MIN_YEAR = 2021;
const MAX_YEAR = 2026;

export default async function Page({ searchParams }: PageProps<"/">) {
  const params = await searchParams;

  const rawYear = Array.isArray(params.year) ? params.year[0] : params.year;
  const parsedYear = Number(rawYear);
  const year =
    Number.isInteger(parsedYear) && parsedYear >= MIN_YEAR && parsedYear <= MAX_YEAR
      ? parsedYear
      : DEFAULT_YEAR;

  const backtest = readBacktestResults();

  // Fetched here (server-side) instead of in a client useEffect so the first
  // paint doesn't wait on an extra browser round trip (JS download + hydrate
  // + fetch) after the page already loaded. Failures fall back to the
  // client-side fetch in Dashboard, same as before this was added.
  const initialKey = `${TEAM}|${year}`;
  const initialData = await getTeamStatsPayload(TEAM, year)
    .then((data) => ({ key: initialKey, data, error: null }))
    .catch((err: unknown) => ({
      key: initialKey,
      data: null,
      error: err instanceof Error ? err.message : "Failed to load stats",
    }));

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-10">
      <header className="mb-8">
        <h1 className="text-2xl font-semibold text-[var(--foreground)]">
          Does this stat actually predict winning?
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
          Georgia&apos;s advanced stats for a season, each paired with a backtest across
          recent seasons so you can see whether it holds up.
        </p>
      </header>

      <Dashboard team={TEAM} year={year} backtest={backtest} initialData={initialData} />
    </main>
  );
}
