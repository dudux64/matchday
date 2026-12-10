"""Fonte de teste sem chave: openfootball/football.json (domínio público, CC0).

Usada só para testar o coletor enquanto não há chave do football-data.org.
Desatualizada (último placar do Brasileirão 2026 em 2026-09-20): não serve para produção.
"""

from __future__ import annotations

import json
import re
import unicodedata
import urllib.request
from datetime import datetime, timezone

from . import config
from .models import Match, Team

URL = "https://raw.githubusercontent.com/openfootball/football.json/master/{season}/br.1.json"
SOURCE = "openfootball"


def _slug(name: str) -> str:
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    return "of-" + re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def _kickoff_utc(date: str, time: str | None) -> str:
    # Horário da fonte é local (Brasília). Sem horário: meio-dia local, marcado como aproximado pelo chamador.
    local = datetime.fromisoformat(f"{date}T{(time or '12:00')[:5]}:00").replace(tzinfo=config.BRT)
    return local.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def fetch_brasileirao(season: int, as_of: str, fetched_at: str) -> tuple[list[Match], list[Team], list[dict]]:
    """Retorna jogos, times e rejeições. Jogo antes de `as_of` sem placar é rejeitado (situação desconhecida)."""
    req = urllib.request.Request(URL.format(season=season), headers={"User-Agent": config.USER_AGENT})
    with urllib.request.urlopen(req, timeout=30) as resp:
        raw = json.loads(resp.read())["matches"]
    matches, teams, rejected = [], {}, []
    for i, x in enumerate(raw):
        score = x.get("score")
        ft = score.get("ft") if isinstance(score, dict) else score if isinstance(score, list) else None
        ht = score.get("ht") if isinstance(score, dict) else None
        has_score = bool(ft) and len(ft) == 2
        if not has_score and x["date"] < as_of:
            rejected.append({"id": f"of-{season}-{i}", "motivo": "jogo passado sem placar na fonte", "data": x["date"]})
            continue
        home, away = Team(_slug(x["team1"]), x["team1"]), Team(_slug(x["team2"]), x["team2"])
        teams[home.id], teams[away.id] = home, away
        matches.append(Match(
            id=f"of-{season}-{i}", competition="BSA", season=str(season),
            matchday=int(m.group()) if (m := re.search(r"\d+", x.get("round", ""))) else None, stage="REGULAR_SEASON",
            kickoff_utc=_kickoff_utc(x["date"], x.get("time")),
            status="finished" if has_score else "scheduled",
            home_id=home.id, away_id=away.id,
            home_goals=int(ft[0]) if has_score else None, away_goals=int(ft[1]) if has_score else None,
            ht_home=int(ht[0]) if has_score and ht else None, ht_away=int(ht[1]) if has_score and ht else None,
            source=SOURCE, fetched_at=fetched_at,
        ))
    return matches, list(teams.values()), rejected
