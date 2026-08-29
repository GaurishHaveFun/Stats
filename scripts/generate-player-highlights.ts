/**
 * Fetches per-player leader facts (most efficient by PPA, most takeaways) from
 * CFBD for every past season and writes them to
 * data/player-highlights/<Team>-<Year>.json. Past-season numbers never
 * change, so these snapshots let the app read from disk instead of
 * re-hitting CFBD on every request/cold start.
 *
 * Run with: npm run generate:player-highlights
 * Requires CFBD_API_KEY in the environment (loaded from .env below).
 */
import { config } from "dotenv";
config();

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { COMPARE_TEAMS } from "@/lib/constants";
import { computePlayerHighlights } from "@/lib/player-highlights";

const PAST_YEARS = [2021, 2022, 2023, 2024, 2025];
const OUT_DIR = path.join(process.cwd(), "data", "player-highlights");

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });

  for (const year of PAST_YEARS) {
    for (const team of COMPARE_TEAMS) {
      process.stdout.write(`Fetching ${team} ${year}... `);
      const highlights = await computePlayerHighlights(team, year);
      const outPath = path.join(OUT_DIR, `${team}-${year}.json`);
      writeFileSync(outPath, JSON.stringify(highlights, null, 2) + "\n");
      console.log(`wrote ${path.relative(process.cwd(), outPath)}`);
      // Small gap between calls to avoid tripping CFBD's rate limiting.
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
