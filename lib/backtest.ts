import "server-only";

import fs from "node:fs";
import path from "node:path";

import type { BacktestResults } from "@/lib/types";

/**
 * Reads public/backtest_results.json from disk at request time so that the
 * offline pipeline overwriting the file is picked up without a rebuild.
 * Returns null if the file is missing or unparseable.
 */
export function readBacktestResults(): BacktestResults | null {
  try {
    const filePath = path.join(process.cwd(), "public", "backtest_results.json");
    const raw = fs.readFileSync(filePath, "utf8");
    return JSON.parse(raw) as BacktestResults;
  } catch {
    return null;
  }
}
