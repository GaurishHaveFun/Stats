"""Fetch (cached) + analyze + write public/backtest_results.json."""

import json
import os
from datetime import datetime, timezone

import analyze
import fetch

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_PATH = os.path.join(HERE, "..", "public", "backtest_results.json")


def main():
    print("Fetching CFBD data (cached calls make re-runs free)...")
    bundle = fetch.pull_all(fetch.SEASONS)

    print("Fetching Georgia/Alabama Five Factors data (cached calls make re-runs free)...")
    uga_bama_bundle = fetch.pull_uga_bama()

    print("Analyzing...")
    downs = analyze.standard_vs_passing_downs(bundle)
    returning = analyze.returning_production(bundle)
    eff = analyze.efficiency(bundle)
    power = analyze.power_success(bundle)
    explosiveness = analyze.explosiveness(bundle)
    crosstab = analyze.efficiency_vs_explosiveness_crosstab(bundle)
    five_factors = analyze.five_factors_uga_bama(uga_bama_bundle)

    result = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "seasons": fetch.SEASONS,
        "returning_production": returning,
        "standard_vs_passing_downs": downs,
        "efficiency": eff,
        "power_success": power,
        "explosiveness": explosiveness,
        "efficiency_vs_explosiveness_crosstab": crosstab,
        "five_factors_uga_bama": five_factors,
    }

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w") as fh:
        json.dump(result, fh, indent=2)
        fh.write("\n")

    print(f"\nWrote {os.path.normpath(OUT_PATH)}\n")
    print("=== Summary ===")
    print(f"Returning production: pooled r = {returning['correlation']} "
          f"({returning['teams_analyzed']} team-seasons)")
    for q in returning["quartiles"]:
        print(f"    {q['label']:<13} mean wins {q['mean_wins']:.2f}  (n={q['teams']})")
    print(f"Efficiency (overall success rate): win rate {eff['win_rate']:.1%} "
          f"({eff['games_analyzed']} games)")
    print(f"Passing downs success rate: win rate {downs['win_rate']:.1%} "
          f"vs standard downs {downs['standard_downs_win_rate']:.1%} "
          f"({downs['games_analyzed']} games)")
    print(f"Power success: win rate {power['win_rate']:.1%} "
          f"({power['games_analyzed']} games)")
    print(f"Explosiveness (IsoPPP): win rate {explosiveness['win_rate']:.1%} "
          f"({explosiveness['games_analyzed']} games)")
    print("Efficiency vs explosiveness crosstab:")
    for key in ("won_both", "efficiency_only", "explosiveness_only", "won_neither"):
        b = crosstab[key]
        print(f"    {key:<20} win rate {b['win_rate']:.1%}  (n={b['games']})")
    print("Five Factors (Georgia/Alabama, 2022-2025):")
    for factor, data in five_factors["factors"].items():
        g, a, c = data["georgia"], data["alabama"], data["combined"]
        print(f"    {factor:<17} Georgia {g['win_rate']:.1%} (n={g['games']})  "
              f"Alabama {a['win_rate']:.1%} (n={a['games']})  "
              f"Combined {c['win_rate']:.1%} (n={c['games']})")


if __name__ == "__main__":
    main()
