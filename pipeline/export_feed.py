"""Gera public/data/feed.json, o arquivo que o site lê (formato em src/lib/data/feed/feed-types.ts).

Só entra o que a fonte gratuita entrega. Nada de escanteio, cartão, finalização, posse, xG ou jogador.
Projeções: a congelada antes do jogo vale; jogo encerrado sem ela recebe uma recalculada só com os jogos
anteriores ao apito, marcada como `retroactive`.
"""

from __future__ import annotations

import bisect
import hashlib
import json
from collections import defaultdict
from datetime import datetime
from pathlib import Path

from . import config, stats
from .store import Store

FEED_PATH = config.ROOT.parent / "public" / "data" / "feed.json"

COMPETITION_INFO = {
    "BSA": ("Brasileirão Série A", "Brasileirão", "Brasil"),
    "CL": ("UEFA Champions League", "Champions", "Europa"),
    "PL": ("Premier League", "Premier League", "Inglaterra"),
    "PD": ("La Liga", "La Liga", "Espanha"),
    "BL1": ("Bundesliga", "Bundesliga", "Alemanha"),
    "SA": ("Serie A", "Serie A", "Itália"),
    "FL1": ("Ligue 1", "Ligue 1", "França"),
    "DED": ("Eredivisie", "Eredivisie", "Holanda"),
    "PPL": ("Primeira Liga", "Liga Portugal", "Portugal"),
    "ELC": ("Championship", "Championship", "Inglaterra"),
    "WC": ("Copa do Mundo", "Copa do Mundo", "Mundo"),
    "EC": ("Eurocopa", "Eurocopa", "Europa"),
}
CUPS = {"CL", "WC", "EC"}  # um time só tem essas como "competição principal" se não jogar liga nacional ligada

COLORS = {
    "red": "#C8102E", "white": "#F4F4F4", "black": "#141414", "blue": "#1D4ED8", "royal blue": "#1D4ED8",
    "sky blue": "#6CABDD", "light blue": "#6CABDD", "navy blue": "#1E2A5A", "navy": "#1E2A5A", "dark blue": "#1E2A5A",
    "yellow": "#F5C518", "gold": "#C9A227", "green": "#15803D", "dark green": "#14532D", "orange": "#F97316",
    "claret": "#7A263A", "maroon": "#7A1F2B", "burgundy": "#7A1F2B", "purple": "#6B21A8", "violet": "#6B21A8",
    "grey": "#6B7280", "gray": "#6B7280", "silver": "#A8A9AD", "brown": "#7C4A1E", "amber": "#F59E0B",
    "pink": "#EC4899", "lilac": "#C084FC", "cyan": "#06B6D4",
}
SHAPES = ["shield", "round", "classic", "diamond"]
PATTERNS = ["plain", "stripes", "hoops", "half", "sash", "chevron"]


def _hash(s: str) -> int:
    return int(hashlib.sha1(s.encode()).hexdigest()[:8], 16)


def _ink(hex_color: str) -> str:
    r, g, b = (int(hex_color[i:i + 2], 16) for i in (1, 3, 5))
    return "#141414" if 0.299 * r + 0.587 * g + 0.114 * b > 150 else "#F4F4F4"


def crest_for(team: dict) -> dict:
    names = [c.strip().lower() for c in (team["colors"] or "").replace("-", "/").split("/") if c.strip()]
    hexes = [COLORS[n] for n in names if n in COLORS]
    h = _hash(team["id"])
    primary = hexes[0] if hexes else "#3F3F46"
    secondary = hexes[1] if len(hexes) > 1 else ("#F4F4F4" if primary != "#F4F4F4" else "#141414")
    return {"shape": SHAPES[h % 4], "pattern": PATTERNS[(h // 4) % 6] if len(hexes) > 1 else "plain",
            "primary": primary, "secondary": secondary, "ink": _ink(primary), "imageUrl": team["crest_url"]}


def to_brt(iso_utc: str) -> str:
    return datetime.fromisoformat(iso_utc.replace("Z", "+00:00")).astimezone(config.BRT).isoformat(timespec="seconds")


def season_key(label: str) -> str:
    return label[:4]


def build_feed(store: Store, now_iso: str) -> dict:
    db = store.db
    matches = [dict(r) for r in db.execute(
        "select * from matches where status in ('scheduled','live','finished') order by kickoff_utc, id")]
    teams = {r["id"]: dict(r) for r in db.execute("select * from teams")}

    current_season: dict[str, str] = {}
    for m in matches:
        if season_key(m["season"]) > season_key(current_season.get(m["competition"], "0")):
            current_season[m["competition"]] = m["season"]

    # Competição principal do time: liga nacional da temporada atual; copa só se não houver liga.
    comps_by_team: dict[str, set[str]] = defaultdict(set)
    for m in matches:
        if m["season"] == current_season[m["competition"]]:
            comps_by_team[m["home_id"]].add(m["competition"])
            comps_by_team[m["away_id"]].add(m["competition"])
    order = list(COMPETITION_INFO)

    def primary(team_id: str) -> str:
        comps = sorted(comps_by_team[team_id], key=order.index)
        leagues = [c for c in comps if c not in CUPS]
        return (leagues or comps)[0]

    competitions = []
    for code in order:
        cur = [m for m in matches if m["competition"] == code and m["season"] == current_season.get(code)]
        if not cur:
            continue
        name, short, country = COMPETITION_INFO[code]
        competitions.append({
            "id": code, "name": name, "shortName": short, "country": country, "season": current_season[code],
            "teamsCount": len({m["home_id"] for m in cur} | {m["away_id"] for m in cur}),
            "roundsCount": max([m["matchday"] or 0 for m in cur] + [1]),
            "coverage": {"xg": False, "possession": False, "lineups": False, "playerRatings": False},
        })

    team_out = []
    for tid in sorted(comps_by_team):
        t = teams[tid]
        tla = (t["tla"] or "").upper()
        team_out.append({
            "id": tid, "competitionId": primary(tid), "name": t["name"], "shortName": t["short_name"] or t["name"],
            "code": tla if len(tla) == 3 else "".join(ch for ch in t["name"].upper() if ch.isalpha())[:3].ljust(3, "X"),
            "city": None, "stadium": t["venue"], "capacity": None, "founded": t["founded"], "country": t["country"],
            "crest": crest_for(t),
        })

    match_out = [{
        "id": m["id"], "competitionId": m["competition"], "season": m["season"], "round": m["matchday"],
        "kickoff": to_brt(m["kickoff_utc"]), "homeTeamId": m["home_id"], "awayTeamId": m["away_id"],
        "venue": None, "status": m["status"], "minute": None,
        "score": {"home": m["home_goals"], "away": m["away_goals"]} if m["status"] == "finished" else None,
        "stats": None, "goals": [],
    } for m in matches]

    # Forma na tabela: últimos 5 da competição, mais recente primeiro.
    finished_by_comp: dict[str, list[dict]] = defaultdict(list)
    for m in matches:
        if m["status"] == "finished" and m["kickoff_utc"] < now_iso:
            finished_by_comp[m["competition"]].append(m)

    def form(code: str, tid: str) -> list[str]:
        out = []
        for m in reversed(finished_by_comp[code]):
            if m["season"] != current_season[code] or tid not in (m["home_id"], m["away_id"]):
                continue
            mine, theirs = (m["home_goals"], m["away_goals"]) if m["home_id"] == tid else (m["away_goals"], m["home_goals"])
            out.append("V" if mine > theirs else "E" if mine == theirs else "D")
            if len(out) == 5:
                break
        return out

    standings = {}
    for code in current_season:
        rows = db.execute("select * from standings where competition=? and as_of=(select max(as_of) from standings where competition=?) order by position",
                          (code, code)).fetchall()
        if rows:
            standings[code] = [{
                "teamId": r["team_id"], "position": r["position"], "played": r["played"], "wins": r["won"], "draws": r["drawn"],
                "losses": r["lost"], "goalsFor": r["goals_for"], "goalsAgainst": r["goals_against"], "points": r["points"],
                "form": form(code, r["team_id"]),
            } for r in rows]

    # Projeções congeladas antes do jogo.
    projections: dict[str, dict] = {}
    by_id = {m["id"]: m for m in matches}

    def sample(code: str, tid: str, cutoff_utc: str) -> int:
        return sum(tid in (x["home_id"], x["away_id"]) for x in finished_by_comp[code] if x["kickoff_utc"] <= cutoff_utc)

    for p in db.execute("select * from projections where model=?", (stats.MODEL_NAME,)):
        m = by_id.get(p["match_id"])
        if not m:
            continue
        projections[p["match_id"]] = {
            "outcome": {"home": p["p_home"], "draw": p["p_draw"], "away": p["p_away"]},
            "lambda": {"home": p["exp_home_goals"], "away": p["exp_away_goals"]},
            "basedOnMatches": {"home": sample(m["competition"], m["home_id"], p["data_cutoff"]),
                               "away": sample(m["competition"], m["away_id"], p["data_cutoff"])},
            "generatedAt": to_brt(p["generated_at"]), "dataCutoff": to_brt(p["data_cutoff"]), "retroactive": False,
        }

    # Jogos encerrados sem projeção congelada: recalculada só com jogos anteriores ao apito.
    for code, fin in finished_by_comp.items():
        results = [stats.Result(m["kickoff_utc"], m["home_id"], m["away_id"], m["home_goals"], m["away_goals"]) for m in fin]
        kickoffs = [r.kickoff for r in results]
        elo, applied = stats.Elo(), 0
        for m, r in zip(fin, results):
            cut = bisect.bisect_left(kickoffs, r.kickoff)  # só jogos que começaram antes deste
            while applied < cut:
                elo.update(results[applied])
                applied += 1
            if m["id"] in projections:
                continue
            hist = results[:cut]
            proj = stats.project(hist, r.home, r.away, elo)
            if not proj:
                continue
            p = proj["probabilidades"]
            projections[m["id"]] = {
                "outcome": {"home": p["mandante"], "draw": p["empate"], "away": p["visitante"]},
                "lambda": {"home": proj["gols_esperados_modelo"]["mandante"], "away": proj["gols_esperados_modelo"]["visitante"]},
                "basedOnMatches": {"home": sum(r.home in (x.home, x.away) for x in hist), "away": sum(r.away in (x.home, x.away) for x in hist)},
                "generatedAt": None, "dataCutoff": to_brt(hist[-1].kickoff), "retroactive": True,
            }

    run = db.execute("select max(finished_at) from ingest_runs where status='ok'").fetchone()[0]
    return {
        "version": 1,
        "generatedAt": to_brt(now_iso),
        "lastUpdated": to_brt(run or now_iso),
        "source": {"name": "football-data.org", "url": "https://www.football-data.org"},
        "model": stats.MODEL_NAME,
        "competitions": competitions,
        "teams": team_out,
        "matches": match_out,
        "standings": standings,
        "projections": projections,
    }


def write_feed(store: Store, now_iso: str, path: Path = FEED_PATH) -> Path:
    feed = build_feed(store, now_iso)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(feed, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return path
