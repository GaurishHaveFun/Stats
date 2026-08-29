/** Next.js renders this automatically (wrapped in a Suspense boundary)
 * while app/page.tsx's server-side data fetch is in flight — both on the
 * very first request and on client-side navigations (e.g. TeamSelector's
 * router.push when the season changes). Without it, the router has nothing
 * to show until the fetch resolves, so the page just looks frozen. */
function TileSkeleton() {
  return (
    <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
      <div className="animate-pulse space-y-3">
        <div className="h-3 w-28 rounded bg-[var(--surface-2)]" />
        <div className="h-9 w-24 rounded bg-[var(--surface-2)]" />
        <div className="h-4 w-20 rounded bg-[var(--surface-2)]" />
        <div className="h-11 w-full rounded bg-[var(--surface-2)]" />
      </div>
    </section>
  );
}

export default function Loading() {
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

      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="animate-pulse space-y-1">
            <div className="h-3 w-10 rounded bg-[var(--surface-2)]" />
            <div className="h-9 w-40 rounded-lg bg-[var(--surface-2)]" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 7 }).map((_, i) => (
            <TileSkeleton key={i} />
          ))}
        </div>
      </div>
    </main>
  );
}
