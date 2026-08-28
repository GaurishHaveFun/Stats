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


# ------------------------------------------------- 1a2. efficiency (overall success rate)

def efficiency(bundle):
    """Overall offensive success rate (CFBD's offense.successRate, not split by
    down type), same join as power_success/explosiveness: /stats/game/advanced
    by gameId.

    Note: defense.successRate is NOT reported as a second cut, for the same
    reason as power_success/explosiveness — a team's offense.successRate in a
    game is numerically identical to its opponent's defense.successRate in
    that same game (same plays, two labels), so it isn't independent evidence.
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

            h = (home_row.get("offense") or {}).get("successRate")
            a = (away_row.get("offense") or {}).get("successRate")
            if h is None or a is None or h == a:
                continue
            ahead = g["home"] if h > a else g["away"]
            offense_rows.append((season, ahead == g["winner"]))

    win_rate, total, by_season = _win_rate_by_season(offense_rows)
    return {
        "methodology": (
            "For each completed FBS-vs-FBS regular season game 2021-2025, the team with the "
            "higher overall offensive success rate (CFBD's offense.successRate: the share of "
            "plays that gained enough yardage to keep the drive 'on schedule' — roughly 50% of "
            "needed yards on 1st down, 70% on 2nd, 100% on 3rd/4th) is 'ahead'; win rate is how "
            "often that team won."
        ),
        "games_analyzed": total,
        "win_rate": win_rate,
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


# ------------------------------------------------- 3. five factors (Georgia/Alabama)

def _uga_bama_team_game_log(bundle, team):
    """Completed regular-season games for `team` (all opponents) across
    bundle['seasons'], with season/gameId/opponent/won."""
    out = []
    for season in bundle["seasons"]:
        for g in bundle["games"][season]:
            if not g.get("completed"):
                continue
            home, away = g.get("homeTeam"), g.get("awayTeam")
            if team not in (home, away):
                continue
            hp, ap = g.get("homePoints"), g.get("awayPoints")
            if hp is None or ap is None or hp == ap:
                continue
            opponent = away if team == home else home
            team_pts = hp if team == home else ap
            opp_pts = ap if team == home else hp
            out.append({
                "season": season,
                "gid": g["id"],
                "opponent": opponent,
                "won": team_pts > opp_pts,
            })
    return out


def _uga_bama_drives_index(bundle):
    """season -> gameId -> offense_team -> list of that offense's drives in
    that game. Both Georgia's and Alabama's own /drives pulls are merged and
    deduped by drive id, since the one UGA-Bama head-to-head game each season
    appears (identically) in both team's pulls."""
    raw = defaultdict(lambda: defaultdict(lambda: defaultdict(dict)))
    for season in bundle["seasons"]:
        for team in bundle["teams"]:
            for d in bundle["drives"][season].get(team, []):
                gid, off = d.get("gameId"), d.get("offense")
                if gid is None or not off:
                    continue
                did = d.get("id", id(d))
                raw[season][gid][off][did] = d
    return {
        season: {gid: {off: list(drs.values()) for off, drs in offs.items()}
                  for gid, offs in games.items()}
        for season, games in raw.items()
    }


def _uga_bama_turnovers_index(bundle):
    """(season, gameId) -> {team: turnovers count} from /games/teams."""
    idx = defaultdict(dict)
    for season in bundle["seasons"]:
        for team in bundle["teams"]:
            for g in bundle["games_teams"][season].get(team, []):
                gid = g.get("id")
                if gid is None:
                    continue
                for t in g.get("teams", []):
                    tname = t.get("team")
                    if not tname:
                        continue
                    for stat in t.get("stats", []):
                        if stat.get("category") == "turnovers":
                            try:
                                idx[(season, gid)][tname] = float(stat.get("stat"))
                            except (TypeError, ValueError):
                                pass
    return idx


def _field_position_and_finishing(team_drives):
    """From one team's offensive drives in one game, compute:
    - avg_start: mean startYardsToGoal (lower = better field position, matches
      CFBD's season-level offense.fieldPosition.averageStart convention).
    - points_per_opportunity: mean points scored on drives that reached
      inside the opponent 40 (approximated as min(start, end) <= 40, since
      CFBD's exact "scoring opportunity" methodology isn't reproducible from
      per-drive fields alone), 7 for a TD drive, 3 for a made FG, else 0.
      None if the team had zero such drives in the game (undefined, not 0).
    """
    if not team_drives:
        return None, None
    starts = [d.get("startYardsToGoal") for d in team_drives if d.get("startYardsToGoal") is not None]
    avg_start = sum(starts) / len(starts) if starts else None

    opp_points = []
    for d in team_drives:
        s, e = d.get("startYardsToGoal"), d.get("endYardsToGoal")
        if s is None or e is None:
            continue
        if min(s, e) <= 40:
            result = d.get("driveResult")
            pts = 7 if result == "TD" else (3 if result == "FG" else 0)
            opp_points.append(pts)
    ppo = sum(opp_points) / len(opp_points) if opp_points else None
    return avg_start, ppo


def five_factors_uga_bama(bundle):
    """Bill Connelly's Five Factors (Efficiency, Explosiveness, Field
    Position, Finishing Drives, Turnovers), backtested as win-rate-when-ahead,
    scoped to Georgia's and Alabama's own game logs (2022-2025 regular
    seasons, all opponents, not the full FBS sample used elsewhere in this
    file). Efficiency/Explosiveness come straight off CFBD's
    /stats/game/advanced (offense.successRate / offense.explosiveness, the
    same fields used by the FBS-wide backtests above). Field Position and
    Finishing Drives aren't available at the game level in CFBD, so they're
    computed per-game from /drives -- see _field_position_and_finishing for
    the approximation used. Turnovers come from /games/teams per-game team
    stat blocks (turnover margin = opponent turnovers - own turnovers).

    For each factor, each team's own per-game observations feed a
    "georgia"/"alabama" win-rate-when-ahead, and a "combined" bucket pools
    both teams' observations (their head-to-head game contributes one
    observation to each team's list, matching how
    efficiency_vs_explosiveness_crosstab counts each team's own game
    observations separately -- not deduplicated).
    """
    teams = bundle["teams"]
    adv_by_season = {season: _advanced_by_game(bundle, season) for season in bundle["seasons"]}
    drv_idx = _uga_bama_drives_index(bundle)
    tov_idx = _uga_bama_turnovers_index(bundle)
    game_logs = {team: _uga_bama_team_game_log(bundle, team) for team in teams}

    factor_rows = {
        factor: {team: [] for team in teams}
        for factor in ("efficiency", "explosiveness", "field_position",
                       "finishing_drives", "turnovers")
    }

    for team in teams:
        for g in game_logs[team]:
            season, gid, opp, won = g["season"], g["gid"], g["opponent"], g["won"]

            adv = adv_by_season.get(season, {}).get(gid, {})
            team_row, opp_row = adv.get(team), adv.get(opp)
            if team_row and opp_row:
                team_off, opp_off = team_row.get("offense") or {}, opp_row.get("offense") or {}

                t_eff, o_eff = team_off.get("successRate"), opp_off.get("successRate")
                if t_eff is not None and o_eff is not None and t_eff != o_eff:
                    factor_rows["efficiency"][team].append((season, (t_eff > o_eff) == won))

                t_exp, o_exp = team_off.get("explosiveness"), opp_off.get("explosiveness")
                if t_exp is not None and o_exp is not None and t_exp != o_exp:
                    factor_rows["explosiveness"][team].append((season, (t_exp > o_exp) == won))

            game_drives = drv_idx.get(season, {}).get(gid, {})
            t_start, t_ppo = _field_position_and_finishing(game_drives.get(team, []))
            o_start, o_ppo = _field_position_and_finishing(game_drives.get(opp, []))
            if t_start is not None and o_start is not None and t_start != o_start:
                factor_rows["field_position"][team].append((season, (t_start < o_start) == won))
            if t_ppo is not None and o_ppo is not None and t_ppo != o_ppo:
                factor_rows["finishing_drives"][team].append((season, (t_ppo > o_ppo) == won))

            tov = tov_idx.get((season, gid), {})
            t_tov, o_tov = tov.get(team), tov.get(opp)
            if t_tov is not None and o_tov is not None:
                margin = o_tov - t_tov  # positive = team forced more takeaways than it gave up
                if margin != 0:
                    factor_rows["turnovers"][team].append((season, (margin > 0) == won))

    methodologies = {
        "efficiency": (
            "For each Georgia and Alabama regular-season game 2022-2025, the team (self or "
            "opponent) with the higher offensive success rate (CFBD's offense.successRate from "
            "/stats/game/advanced) is 'ahead'; win rate is how often the ahead side won, scoped "
            "to Georgia's and Alabama's own schedules rather than the full FBS sample."
        ),
        "explosiveness": (
            "For each Georgia and Alabama regular-season game 2022-2025, the team (self or "
            "opponent) with the higher offensive explosiveness (CFBD's offense.explosiveness / "
            "IsoPPP) is 'ahead'; win rate is how often the ahead side won, scoped to Georgia's "
            "and Alabama's own schedules rather than the full FBS sample."
        ),
        "field_position": (
            "CFBD only reports offense.fieldPosition.averageStart at the season level, not per "
            "game, so this is computed here per game from /drives as the mean startYardsToGoal "
            "across a team's own offensive drives in that game -- lower is better (starting "
            "closer to the opponent's end zone), the inverse of every other factor here. The "
            "team (self or opponent) with the lower average start is 'ahead'; win rate is how "
            "often the ahead side won. This is a per-drive approximation of CFBD's precomputed "
            "season figure, not a reproduction of it."
        ),
        "finishing_drives": (
            "CFBD only reports offense.totalOpportunies/pointsPerOpportunity at the season "
            "level, not per game, so this is approximated here per game from /drives: a drive "
            "counts as a 'scoring opportunity' if it reached inside the opponent 40 "
            "(min(startYardsToGoal, endYardsToGoal) <= 40), worth 7 points for a TD drive, 3 for "
            "a made FG, else 0; points-per-opportunity is the mean over a team's own opportunity "
            "drives in that game (games with zero opportunities are skipped, not scored 0). This "
            "is an approximation of CFBD's own methodology, not an exact replica -- validate "
            "directionally. The team (self or opponent) with the higher points-per-opportunity "
            "is 'ahead'; win rate is how often the ahead side won."
        ),
        "turnovers": (
            "For each Georgia and Alabama regular-season game 2022-2025, turnover margin (own "
            "opponent's turnovers stat minus own turnovers stat, from /games/teams' per-game "
            "'turnovers' category) determines who's 'ahead': positive margin means the team "
            "forced more takeaways than it gave away. Win rate is how often the ahead side won."
        ),
    }

    factors_out = {}
    for factor, methodology in methodologies.items():
        result = {"methodology": methodology}
        combined_rows = []
        for team in teams:
            rows = factor_rows[factor][team]
            combined_rows.extend(rows)
            win_rate, n, by_season = _win_rate_by_season(rows)
            result[team.lower()] = {"win_rate": win_rate, "games": n, "by_season": by_season}
        win_rate, n, by_season = _win_rate_by_season(combined_rows)
        result["combined"] = {"win_rate": win_rate, "games": n, "by_season": by_season}
        factors_out[factor] = result

    return {
        "seasons": bundle["seasons"],
        "teams": teams,
        "factors": factors_out,
    }
