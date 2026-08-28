import Dashboard from "@/components/Dashboard";
import { readBacktestResults } from "@/lib/backtest";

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

      <Dashboard team={TEAM} year={year} backtest={backtest} />
    </main>
  );
}
