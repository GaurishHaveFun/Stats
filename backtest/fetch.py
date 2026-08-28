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
