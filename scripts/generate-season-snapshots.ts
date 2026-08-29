/**
 * Fetches TeamStatsPayload from CFBD for every past season and writes it to
 * data/team-stats/<Team>-<Year>.json. Past-season numbers never change, so
 * these snapshots let the app read from disk instead of re-hitting CFBD
 * (and paying its full-league fetch cost) on every request/cold start.
 *
 * Run with: npm run generate:snapshots
 * Requires CFBD_API_KEY in the environment (loaded from .env below).
 */
import { config } from "dotenv";
config();

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { COMPARE_TEAMS } from "@/lib/constants";
import { getTeamStatsPayload } from "@/lib/team-stats";

const PAST_YEARS = [2021, 2022, 2023, 2024, 2025];
const OUT_DIR = path.join(process.cwd(), "data", "team-stats");

/** getTeamStatsPayload swallows individual endpoint failures internally
 * (returning empty arrays instead of throwing) so callers get partial data
 * instead of an error. CFBD occasionally 502s under the burst of ~10
 * concurrent requests one payload fires, so a "success" can still come back
 * with gamesPlayed: 0. We can't see through the swallowed errors, so we just
 * treat a 0-games payload as a signal to retry the whole thing. */
async function fetchWithRetry(
  team: string,
  year: number,
  attempts = 5,
): Promise<Awaited<ReturnType<typeof getTeamStatsPayload>>> {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const payload = await getTeamStatsPayload(team, year);
    if (payload.gamesPlayed > 0) return payload;
    console.log(`  (attempt ${attempt} came back empty, likely a transient CFBD 502 — retrying)`);
    await new Promise((r) => setTimeout(r, 3000 * attempt));
  }
  throw new Error(`${team} ${year}: still empty after ${attempts} attempts`);
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });

  for (const year of PAST_YEARS) {
    for (const team of COMPARE_TEAMS) {
      process.stdout.write(`Fetching ${team} ${year}... `);
      const payload = await fetchWithRetry(team, year);
      const outPath = path.join(OUT_DIR, `${team}-${year}.json`);
      writeFileSync(outPath, JSON.stringify(payload, null, 2) + "\n");
      console.log(`wrote ${path.relative(process.cwd(), outPath)}`);
      // Small gap between calls to avoid tripping CFBD's rate limiting again.
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
