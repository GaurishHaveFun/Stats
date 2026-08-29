import Dashboard from "@/components/Dashboard";
import { readBacktestResults } from "@/lib/backtest";
import { COMPARE_TEAMS } from "@/lib/constants";
import { getTeamStatsPayload } from "@/lib/team-stats";
import type { TeamStatsPayload } from "@/lib/types";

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
  // + fetch) after the page already loaded. Both compare teams are fetched
  // too (in the same Promise.all, so it costs no extra wall-clock time) so
  // the Compare toggle is instant on first click instead of firing two more
  // fetches — one of which would just duplicate the Georgia fetch below,
  // since this page is locked to Georgia. Failures fall back to the
  // client-side fetches in Dashboard, same as before this was added.
  async function fetchTeamResult(teamName: string) {
    return getTeamStatsPayload(teamName, year)
      .then((data) => ({ data: data as TeamStatsPayload | null, error: null as string | null }))
      .catch((err: unknown) => ({
        data: null as TeamStatsPayload | null,
        error: err instanceof Error ? err.message : `Failed to load stats for ${teamName}`,
      }));
  }

  const [georgiaResult, alabamaResult] = await Promise.all([
    fetchTeamResult(TEAM),
    fetchTeamResult(COMPARE_TEAMS[1]),
  ]);

  const initialData = { key: `${TEAM}|${year}`, ...georgiaResult };
  const initialCompareData = {
    key: `compare|${year}`,
    georgia: georgiaResult.data,
    alabama: alabamaResult.data,
    error: georgiaResult.error ?? alabamaResult.error,
  };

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

      <Dashboard
        team={TEAM}
        year={year}
        backtest={backtest}
        initialData={initialData}
        initialCompareData={initialCompareData}
      />
    </main>
  );
}
