"""The three computations, run entirely off cached data."""

from collections import defaultdict

import numpy as np
import pandas as pd


# ---------------------------------------------------------------- shared helpers

def fbs_game_index(bundle):
    """{season: {gameId: {...}}} for completed FBS-vs-FBS regular season games."""
    index = {}
    for season in bundle["seasons"]:
        fbs = bundle["fbs_teams"][season]
        per_season = {}
        for g in bundle["games"][season]:
            if not g.get("completed"):
                continue
            hc, ac = g.get("homeClassification"), g.get("awayClassification")
            home, away = g.get("homeTeam"), g.get("awayTeam")
            if hc != "fbs" or ac != "fbs":
                continue
            if home not in fbs or away not in fbs:
                continue
            hp, ap = g.get("homePoints"), g.get("awayPoints")
            if hp is None or ap is None or hp == ap:
                continue  # ties / missing scores give no "winner" signal
            per_season[g["id"]] = {
                "season": season,
                "home": home,
                "away": away,
                "winner": home if hp > ap else away,
            }
        index[season] = per_season
    return index


def _advanced_by_game(bundle, season):
    """gameId -> {team: full /stats/game/advanced row} for one season."""
    adv = defaultdict(dict)
    for row in bundle["game_advanced"][season]:
        gid, team = row.get("gameId"), row.get("team")
        if gid is None or not team:
            continue
        adv[gid][team] = row
    return adv


def _win_rate_by_season(rows):
    """rows: list of (season, ahead_team_won: bool)."""
    by_season = defaultdict(lambda: [0, 0])
    for season, won in rows:
        by_season[season][1] += 1
        if won:
            by_season[season][0] += 1
    out = []
    for season in sorted(by_season):
        wins, games = by_season[season]
        out.append({
            "season": season,
            "win_rate": round(wins / games, 4) if games else 0.0,
            "games": games,
        })
    total = sum(g for _, g in by_season.values())
    wins = sum(w for w, _ in by_season.values())
    return (round(wins / total, 4) if total else 0.0), total, out


# ------------------------------------------------- 1. standard vs passing downs

def standard_vs_passing_downs(bundle):
    games = fbs_game_index(bundle)
    passing_rows, standard_rows = [], []

    for season in bundle["seasons"]:
        # gameId -> {team: offense stats}
        adv = defaultdict(dict)
        for row in bundle["game_advanced"][season]:
            gid, team = row.get("gameId"), row.get("team")
            off = row.get("offense") or {}
            if gid is None or not team or not off:
                continue
            adv[gid][team] = off

        for gid, g in games[season].items():
            teams = adv.get(gid)
            if not teams:
                continue
            home_off, away_off = teams.get(g["home"]), teams.get(g["away"])
            if not home_off or not away_off:
                continue
            for key, rows in (("passingDowns", passing_rows),
                              ("standardDowns", standard_rows)):
                h = (home_off.get(key) or {}).get("successRate")
                a = (away_off.get(key) or {}).get("successRate")
                if h is None or a is None or h == a:
                    continue
                ahead = g["home"] if h > a else g["away"]
                rows.append((season, ahead == g["winner"]))

    win_rate, total, by_season = _win_rate_by_season(passing_rows)
    std_rate, _, _ = _win_rate_by_season(standard_rows)
    return {
        "methodology": (
            "For each completed FBS-vs-FBS regular season game 2021-2025, the team with the "
            "higher offensive passing-downs success rate is 'ahead'; win rate is how often that "
            "team won, with the same calculation on standard-downs success rate as a baseline."
        ),
        "games_analyzed": total,
        "win_rate": win_rate,
        "standard_downs_win_rate": std_rate,
        "by_season": by_season,
    }


# ------------------------------------------------- 1b. power success

def power_success(bundle):
    """Short-yardage conversion rate (CFBD-precomputed offense.powerSuccess),
    same join as standard_vs_passing_downs: /stats/game/advanced by gameId.

    Note: defense.powerSuccess is NOT reported as a second cut here. It's the
    same underlying set of plays viewed from the other side (a team's
    offense.powerSuccess in a game is numerically identical to its opponent's
    defense.powerSuccess in that same game, confirmed against raw cached
    responses), so an "ahead on offense" vs "ahead on defense (allowed)"
    comparison for the same two teams always agrees — it isn't independent
    evidence, just the same result relabeled.
    """
    games = fbs_game_index(bundle)
    offense_rows = []

    for season in bundle["seasons"]:
        adv = defaultdict(dict)
        for row in bundle["game_advanced"][season]:
            gid, team = row.get("gameId"), row.get("team")
            if gid is None or not team:
                continue
            adv[gid][team] = row

        for gid, g in games[season].items():
            teams = adv.get(gid)
            if not teams:
                continue
            home_row, away_row = teams.get(g["home"]), teams.get(g["away"])
            if not home_row or not away_row:
                continue

            h = (home_row.get("offense") or {}).get("powerSuccess")
            a = (away_row.get("offense") or {}).get("powerSuccess")
            if h is None or a is None or h == a:
                continue
            ahead = g["home"] if h > a else g["away"]
            offense_rows.append((season, ahead == g["winner"]))

    win_rate, total, by_season = _win_rate_by_season(offense_rows)
    return {
        "methodology": (
            "For each completed FBS-vs-FBS regular season game 2021-2025, the team with the "
            "higher offensive power success rate (CFBD's offense.powerSuccess: short-yardage "
            "runs on 3rd/4th-and-2-or-less, or 1st/2nd-and-goal from the 2, converted into a "
            "1st down or TD) is 'ahead'; win rate is how often that team won."
        ),
        "games_analyzed": total,
        "win_rate": win_rate,
        "by_season": by_season,
    }


# ------------------------------------------------- 1c. explosiveness (IsoPPP)

def explosiveness(bundle):
    """Average PPA on plays that were already successful (CFBD-precomputed
    offense.explosiveness), same join as power_success/standard_vs_passing_downs.

    Note: defense.explosiveness is NOT reported as a second cut, for the same
    reason as power_success — confirmed against raw cached responses that a
    team's offense.explosiveness in a game is numerically identical to its
    opponent's defense.explosiveness in that same game (same plays, two
    labels), so it is not independent evidence.
    """
    games = fbs_game_index(bundle)
    offense_rows = []

    for season in bundle["seasons"]:
        adv = _advanced_by_game(bundle, season)

        for gid, g in games[season].items():
            teams = adv.get(gid)
            if not teams:
                continue
            home_row, away_row = teams.get(g["home"]), teams.get(g["away"])
            if not home_row or not away_row:
                continue

            h = (home_row.get("offense") or {}).get("explosiveness")
            a = (away_row.get("offense") or {}).get("explosiveness")
            if h is None or a is None or h == a:
                continue
            ahead = g["home"] if h > a else g["away"]
            offense_rows.append((season, ahead == g["winner"]))

    win_rate, total, by_season = _win_rate_by_season(offense_rows)
    return {
        "methodology": (
            "For each completed FBS-vs-FBS regular season game 2021-2025, the team with the "
            "higher offensive explosiveness (CFBD's offense.explosiveness / IsoPPP: average "
            "PPA on plays that were already 'successful', i.e. how big a play tends to be given "
            "that it worked) is 'ahead'; win rate is how often that team won."
        ),
        "games_analyzed": total,
        "win_rate": win_rate,
        "by_season": by_season,
    }


def efficiency_vs_explosiveness_crosstab(bundle):
    """Classify each team, per game, on two axes: did they have the higher
    offensive success rate than their opponent ('efficiency'), and did they
    have the higher offensive explosiveness ('explosiveness')? Four buckets
    result (each team-game observation lands in exactly one), and each
    bucket's win rate tests Bill Connelly's revised claim that efficiency
    matters more than explosiveness: if true, efficiency_only should out-win
    explosiveness_only.

    Both teams in a game are classified (so this has ~2x the observations of
    the single-stat backtests above); a game is skipped entirely if either
    axis ties between the two teams, since 'won' is undefined on that axis.
    """
    games = fbs_game_index(bundle)
    buckets = {
        "won_both": [0, 0],
        "efficiency_only": [0, 0],
        "explosiveness_only": [0, 0],
        "won_neither": [0, 0],
    }

    for season in bundle["seasons"]:
        adv = _advanced_by_game(bundle, season)

        for gid, g in games[season].items():
            teams = adv.get(gid)
            if not teams:
                continue
            home_row, away_row = teams.get(g["home"]), teams.get(g["away"])
            if not home_row or not away_row:
                continue

            home_off, away_off = home_row.get("offense") or {}, away_row.get("offense") or {}
            h_eff, a_eff = home_off.get("successRate"), away_off.get("successRate")
            h_exp, a_exp = home_off.get("explosiveness"), away_off.get("explosiveness")
            if None in (h_eff, a_eff, h_exp, a_exp):
                continue
            if h_eff == a_eff or h_exp == a_exp:
                continue  # tie on either axis: "won" undefined for both teams

            for team, team_eff, opp_eff, team_exp, opp_exp, team_won in (
                (g["home"], h_eff, a_eff, h_exp, a_exp, g["winner"] == g["home"]),
                (g["away"], a_eff, h_eff, a_exp, h_exp, g["winner"] == g["away"]),
            ):
                won_eff = team_eff > opp_eff
                won_exp = team_exp > opp_exp
                if won_eff and won_exp:
                    key = "won_both"
                elif won_eff:
                    key = "efficiency_only"
                elif won_exp:
                    key = "explosiveness_only"
                else:
                    key = "won_neither"
                buckets[key][1] += 1
                if team_won:
                    buckets[key][0] += 1

    return {
        key: {
            "games": n,
            "win_rate": round(wins / n, 4) if n else 0.0,
        }
        for key, (wins, n) in buckets.items()
    }


# ------------------------------------------------- 2. returning production

def returning_production(bundle):
    # season-wide win totals from /games, all opponents (conventional win totals)
    wins = defaultdict(int)
    for season in bundle["seasons"]:
        for g in bundle["games"][season]:
            if not g.get("completed"):
                continue
            hp, ap = g.get("homePoints"), g.get("awayPoints")
            if hp is None or ap is None or hp == ap:
                continue
            winner = g["homeTeam"] if hp > ap else g["awayTeam"]
            wins[(season, winner)] += 1
            loser = g["awayTeam"] if hp > ap else g["homeTeam"]
            wins.setdefault((season, loser), wins.get((season, loser), 0))

    records = []
    for season in bundle["seasons"]:
        fbs = bundle["fbs_teams"][season]
        for row in bundle["returning"][season]:
            team = row.get("team")
            pct = row.get("percentPPA")
            if not team or pct is None or team not in fbs:
                continue
            records.append({
                "season": season,
                "team": team,
                "percent_ppa": float(pct),
                "wins": int(wins.get((season, team), 0)),
            })

    df = pd.DataFrame(records)
    by_season = []
    for season, sub in df.groupby("season"):
        r = sub["percent_ppa"].corr(sub["wins"])
        by_season.append({
            "season": int(season),
            "correlation": round(float(r), 4) if pd.notna(r) else 0.0,
            "teams": int(len(sub)),
        })

    pooled = df["percent_ppa"].corr(df["wins"])
    pooled = round(float(pooled), 4) if pd.notna(pooled) else 0.0

    labels = ["Q1 (lowest)", "Q2", "Q3", "Q4 (highest)"]
    df["quartile"] = pd.qcut(df["percent_ppa"], 4, labels=labels)
    quartiles = []
    for label in labels:
        sub = df[df["quartile"] == label]
        quartiles.append({
            "label": label,
            "mean_wins": round(float(sub["wins"].mean()), 2) if len(sub) else 0.0,
            "teams": int(len(sub)),
        })

    return {
        "methodology": (
            "Pearson correlation between each FBS team's returning production (percentPPA) and "
            "its regular-season win total, computed per season and pooled across 2021-2025, "
            "with teams also bucketed into percentPPA quartiles by mean wins."
        ),
        "correlation": pooled,
        "quartiles": quartiles,
        "by_season": by_season,
        "teams_analyzed": int(len(df)),
    }
