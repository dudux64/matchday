"""Cliente do football-data.org (API v4, plano grátis).

Respeita 10 chamadas por minuto, repete em erro 429/5xx e conta as chamadas feitas.
Converte a resposta para o formato interno (models.py).
"""

from __future__ import annotations

import json
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone

from . import config
from .models import Match, StandingRow, Team

STATUS_MAP = {
    "SCHEDULED": "scheduled", "TIMED": "scheduled",
    "IN_PLAY": "live", "PAUSED": "live", "LIVE": "live",
    "FINISHED": "finished", "AWARDED": "finished",
    "POSTPONED": "postponed", "SUSPENDED": "postponed",
    "CANCELLED": "cancelled",
}
SOURCE = "football-data"


class ApiError(RuntimeError):
    pass


class FootballDataClient:
    def __init__(self, token: str, min_interval: float = config.FOOTBALL_DATA_MIN_INTERVAL_S, max_retries: int = 3):
        if not token:
            raise ApiError("FOOTBALL_DATA_TOKEN ausente (variável de ambiente ou .env.local)")
        self._token = token
        self._min_interval = min_interval
        self._max_retries = max_retries
        self._last_call = 0.0
        self.requests_made = 0

    def get(self, path: str, params: dict | None = None) -> dict:
        url = f"{config.FOOTBALL_DATA_BASE}{path}"
        if params:
            url += "?" + urllib.parse.urlencode(params)
        for attempt in range(self._max_retries + 1):
            wait = self._min_interval - (time.monotonic() - self._last_call)
            if wait > 0:
                time.sleep(wait)
            req = urllib.request.Request(url, headers={"X-Auth-Token": self._token, "User-Agent": config.USER_AGENT})
            self._last_call = time.monotonic()
            self.requests_made += 1
            try:
                with urllib.request.urlopen(req, timeout=30) as resp:
                    return json.loads(resp.read())
            except urllib.error.HTTPError as e:
                if e.code == 429 and attempt < self._max_retries:
                    reset = e.headers.get("X-RequestCounter-Reset")
                    time.sleep(int(reset) + 1 if reset and reset.isdigit() else 60)
                    continue
                if 500 <= e.code < 600 and attempt < self._max_retries:
                    time.sleep(10 * (attempt + 1))
                    continue
                raise ApiError(f"HTTP {e.code} em {path}") from e
            except (urllib.error.URLError, TimeoutError) as e:
                if attempt < self._max_retries:
                    time.sleep(10 * (attempt + 1))
                    continue
                raise ApiError(f"rede: {e} em {path}") from e
        raise ApiError(f"falhou após repetições: {path}")

    def matches_between(self, date_from: str, date_to: str, competitions: list[str]) -> dict:
        # A API aceita no máximo 10 dias por consulta.
        return self.get("/matches", {"dateFrom": date_from, "dateTo": date_to, "competitions": ",".join(competitions)})

    def competition_matches(self, code: str, season: int | None = None) -> dict:
        return self.get(f"/competitions/{code}/matches", {"season": season} if season else None)

    def competition_teams(self, code: str) -> dict:
        return self.get(f"/competitions/{code}/teams")

    def standings(self, code: str) -> dict:
        return self.get(f"/competitions/{code}/standings")


# ---------- conversão ----------

def team_id(raw: dict) -> str:
    return f"fd-{raw['id']}"


def season_label(season: dict | None) -> str:
    if not season or not season.get("startDate"):
        return "?"
    start, end = season["startDate"][:4], (season.get("endDate") or season["startDate"])[:4]
    return start if start == end else f"{start}/{end[2:]}"


def _goals(score: dict) -> tuple[int | None, int | None]:
    full = score.get("fullTime") or {}
    home, away = full.get("home"), full.get("away")
    # Em disputa de pênaltis a API pode somar os pênaltis ao placar; o Matchday guarda só a bola rolando.
    pens = score.get("penalties") or {}
    if score.get("duration") == "PENALTY_SHOOTOUT" and home is not None and pens.get("home") is not None:
        home, away = home - pens["home"], away - pens["away"]
    return home, away


def parse_match(raw: dict, fetched_at: str, competition_code: str | None = None) -> tuple[Match, list[Team]]:
    score = raw.get("score") or {}
    status = STATUS_MAP.get(raw.get("status", ""), raw.get("status", "").lower())
    hg, ag = _goals(score)
    half = score.get("halfTime") or {}
    if status != "finished":
        hg = ag = None
        half = {}
    teams = [
        Team(team_id(t), t.get("name") or "?", t.get("shortName"), t.get("tla"), t.get("crest"))
        for t in (raw["homeTeam"], raw["awayTeam"])
    ]
    match = Match(
        id=f"fd-{raw['id']}",
        competition=competition_code or (raw.get("competition") or {}).get("code") or "?",
        season=season_label(raw.get("season")),
        matchday=raw.get("matchday"),
        stage=raw.get("stage"),
        kickoff_utc=raw["utcDate"],
        status=status,
        home_id=teams[0].id,
        away_id=teams[1].id,
        home_goals=hg,
        away_goals=ag,
        ht_home=half.get("home"),
        ht_away=half.get("away"),
        source=SOURCE,
        fetched_at=fetched_at,
    )
    return match, teams


def parse_team_details(raw: dict) -> Team:
    founded = raw.get("founded")
    return Team(team_id(raw), raw.get("name") or "?", raw.get("shortName"), raw.get("tla"), raw.get("crest"),
                venue=raw.get("venue") or None, founded=founded if isinstance(founded, int) and founded > 1800 else None,
                colors=raw.get("clubColors") or None, country=(raw.get("area") or {}).get("name"))


def parse_standings(raw: dict, as_of: str) -> tuple[list[StandingRow], list[Team]]:
    code = (raw.get("competition") or {}).get("code", "?")
    season = season_label(raw.get("season"))
    rows, teams = [], []
    for block in raw.get("standings", []):
        if block.get("type") != "TOTAL":
            continue
        for r in block.get("table", []):
            t = r["team"]
            teams.append(Team(team_id(t), t.get("name") or "?", t.get("shortName"), t.get("tla"), t.get("crest")))
            rows.append(StandingRow(
                competition=code, season=season, as_of=as_of, team_id=team_id(t),
                position=r["position"], played=r["playedGames"], won=r["won"], drawn=r["draw"], lost=r["lost"],
                goals_for=r["goalsFor"], goals_against=r["goalsAgainst"], points=r["points"], source=SOURCE,
            ))
    return rows, teams


def now_utc_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
