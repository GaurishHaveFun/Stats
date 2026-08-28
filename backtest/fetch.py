"""Data pulls, one function per CFBD source. All go through cfbd_client.get,
so a warm cache means zero network traffic."""

import cfbd_client

SEASONS = [2021, 2022, 2023, 2024, 2025]


def fbs_teams_raw(season):
    """Raw /teams/fbs rows for a season (school, abbreviation, alternateNames...)."""
    return cfbd_client.get("/teams/fbs", {"year": season})


def fbs_teams(season):
    """Set of FBS team names for a season (classifications shift year to year)."""
    return {t["school"] for t in fbs_teams_raw(season) if t.get("school")}


def games(season):
    return cfbd_client.get("/games", {"year": season, "seasonType": "regular"})


def game_advanced(season):
    return cfbd_client.get(
        "/stats/game/advanced", {"year": season, "seasonType": "regular"}
    )


def returning_production(season):
    return cfbd_client.get("/player/returning", {"year": season})


UGA_BAMA_SEASONS = [2022, 2023, 2024, 2025]
UGA_BAMA_TEAMS = ["Georgia", "Alabama"]


def games_teams(season, team):
    """Per-game team box score stats (incl. turnovers), for every game `team`
    played in `season`. Querying with one team returns both teams' stat
    blocks for each game."""
    return cfbd_client.get(
        "/games/teams", {"year": season, "team": team, "seasonType": "regular"}
    )


def drives(season, team):
    """Every drive (both offenses) from every game `team` played in `season`."""
    return cfbd_client.get(
        "/drives", {"year": season, "seasonType": "regular", "team": team}
    )


def pull_uga_bama(seasons=UGA_BAMA_SEASONS, teams=UGA_BAMA_TEAMS, verbose=True):
    """Pull (or load from cache) just what's needed for the Georgia/Alabama
    Five Factors backtest: each season's full games list + game/advanced
    (reused as-is, already scoped by season not team), plus games/teams and
    drives scoped per team via `team=` params. Does not touch SEASONS/pull_all
    used by the other backtests."""
    bundle = {
        "seasons": list(seasons), "teams": list(teams),
        "games": {}, "game_advanced": {}, "games_teams": {}, "drives": {},
    }
    for season in seasons:
        if verbose:
            print(f"  [{season}] games/advanced (full season) ...", flush=True)
        bundle["games"][season] = games(season)
        bundle["game_advanced"][season] = game_advanced(season)
        bundle["games_teams"][season] = {}
        bundle["drives"][season] = {}
        for team in teams:
            if verbose:
                print(f"  [{season}] games/teams + drives for {team} ...", flush=True)
            bundle["games_teams"][season][team] = games_teams(season, team)
            bundle["drives"][season][team] = drives(season, team)
    return bundle


def pull_all(seasons=SEASONS, verbose=True):
    """Pull (or load from cache) every data source for every season."""
    bundle = {"seasons": list(seasons), "fbs_teams": {},
              "games": {}, "game_advanced": {}, "returning": {}}
    for season in seasons:
        if verbose:
            print(f"  [{season}] teams/games/advanced/returning ...", flush=True)
        bundle["fbs_teams"][season] = fbs_teams(season)
        bundle["games"][season] = games(season)
        bundle["game_advanced"][season] = game_advanced(season)
        bundle["returning"][season] = returning_production(season)
        if verbose:
            print(
                f"  [{season}] games={len(bundle['games'][season])} "
                f"adv={len(bundle['game_advanced'][season])} "
                f"returning={len(bundle['returning'][season])}",
                flush=True,
            )
    return bundle
