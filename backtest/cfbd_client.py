"""Thin CFBD API client: auth, on-disk cache, retry/backoff.

This is the ONLY module in the backtest that touches the network. Everything
else reads through it, so re-runs are free and analysis iteration is fast.
"""

import hashlib
import json
import os
import re
import time

import requests

BASE_URL = "https://api.collegefootballdata.com"
HERE = os.path.dirname(os.path.abspath(__file__))
CACHE_DIR = os.path.join(HERE, "cache")
ENV_PATH = os.path.join(os.path.dirname(HERE), ".env")

MIN_INTERVAL = 0.4       # polite delay between live network calls (free tier)
MAX_ATTEMPTS = 4
TIMEOUT = 60

_last_call = [0.0]
_api_key = [None]


class CFBDAuthError(RuntimeError):
    pass


def _load_key():
    """Parse CFBD_API_KEY out of .env, tolerating `KEY= "value"` spacing."""
    if _api_key[0]:
        return _api_key[0]
    key = os.environ.get("CFBD_API_KEY")
    if not key and os.path.exists(ENV_PATH):
        with open(ENV_PATH) as fh:
            m = re.search(r'CFBD_API_KEY=\s*"?([^"\n]+)"?', fh.read())
        if m:
            key = m.group(1).strip()
    if not key:
        raise CFBDAuthError(
            "No CFBD_API_KEY found. Set CFBD_API_KEY in the environment or in "
            f"{ENV_PATH} as CFBD_API_KEY=\"your-key\"."
        )
    _api_key[0] = key
    return key


def cache_path(path, params):
    items = sorted((str(k), str(v)) for k, v in (params or {}).items())
    raw = path + "?" + "&".join(f"{k}={v}" for k, v in items)
    return os.path.join(CACHE_DIR, hashlib.sha1(raw.encode()).hexdigest() + ".json")


def _throttle():
    delta = time.time() - _last_call[0]
    if delta < MIN_INTERVAL:
        time.sleep(MIN_INTERVAL - delta)
    _last_call[0] = time.time()


def get(path, params=None):
    """GET {BASE_URL}{path} with params, served from disk cache when possible."""
    params = params or {}
    cpath = cache_path(path, params)
    if os.path.exists(cpath):
        with open(cpath) as fh:
            return json.load(fh)

    os.makedirs(CACHE_DIR, exist_ok=True)
    headers = {"Authorization": f"Bearer {_load_key()}", "Accept": "application/json"}
    url = BASE_URL + path
    backoff = 1.5
    last_err = None

    for attempt in range(1, MAX_ATTEMPTS + 1):
        _throttle()
        try:
            resp = requests.get(url, params=params, headers=headers, timeout=TIMEOUT)
        except requests.RequestException as exc:
            last_err = exc
            time.sleep(backoff ** attempt)
            continue

        if resp.status_code == 401:
            raise CFBDAuthError(
                "CFBD API returned 401 Unauthorized. Check that CFBD_API_KEY in "
                f"{ENV_PATH} is present and valid (all CFBD endpoints require auth)."
            )
        if resp.status_code == 429 or resp.status_code >= 500:
            last_err = RuntimeError(f"HTTP {resp.status_code} from {path} {params}")
            time.sleep(backoff ** attempt)
            continue
        if not resp.ok:
            raise RuntimeError(
                f"HTTP {resp.status_code} from {path} {params}: {resp.text[:300]}"
            )

        data = resp.json()
        tmp = cpath + ".tmp"
        with open(tmp, "w") as fh:
            json.dump(data, fh)
        os.replace(tmp, cpath)
        return data

    raise RuntimeError(f"Giving up on {path} {params} after {MAX_ATTEMPTS} attempts: {last_err}")
