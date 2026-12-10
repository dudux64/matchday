"""Execução diária do Matchday: coleta, valida, grava, calcula e exporta o JSON do dia.

Produção (precisa de FOOTBALL_DATA_TOKEN):
    python -X utf8 -m pipeline.run
Teste sem chave (fonte desatualizada, simula um dia passado):
    python -X utf8 -m pipeline.run --source openfootball --date 2026-09-21

Saída: pipeline/output/daily/AAAA-MM-DD.json e o banco pipeline/output/matchday.sqlite.
Campo sem dado não aparece no JSON (não vira zero nem null).
"""

from __future__ import annotations

import argparse
import json
import sys
from collections import defaultdict
from datetime import date as Date, datetime, time, timedelta, timezone

from . import config, export_feed, football_data, openfootball, stats
from .models import ValidationError, validate_match, validate_standing
from .store import Store


def utc_iso(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def collect_football_data(store: Store, run_id: int, as_of: str, fetched_at: str) -> tuple[int, int, int]:
    client = football_data.FootballDataClient(config.football_data_token() or "")
    upserted = rejected = 0
    for code in config.enabled_competitions():
        try:
            raw = client.competition_matches(code)
        except football_data.ApiError as e:  # uma competição fora do ar não derruba as outras
            store.log_error(run_id, football_data.SOURCE, "matches", code, str(e))
            rejected += 1
            continue
        for m in raw.get("matches", []):
            try:
                match, teams = football_data.parse_match(m, fetched_at, code)
                validate_match(match)
            except (ValidationError, KeyError, TypeError) as e:
                store.log_error(run_id, football_data.SOURCE, "match", str(m.get("id")), str(e), m)
                rejected += 1
                continue
            for t in teams:
                store.upsert_team(t)
            store.upsert_match(match)
            upserted += 1
        try:
            for raw_team in client.competition_teams(code).get("teams", []):
                store.upsert_team(football_data.parse_team_details(raw_team))
        except football_data.ApiError as e:
            store.log_error(run_id, football_data.SOURCE, "teams", code, str(e))
        try:
            rows, teams = football_data.parse_standings(client.standings(code), as_of)
        except football_data.ApiError as e:  # copa sem tabela (ex.: mata-mata) não derruba a execução
            store.log_error(run_id, football_data.SOURCE, "standings", code, str(e))
            continue
        for t in teams:
            store.upsert_team(t)
        for r in rows:
            try:
                validate_standing(r)
            except ValidationError as e:
                store.log_error(run_id, football_data.SOURCE, "standings", f"{code}:{r.team_id}", str(e))
                rejected += 1
                continue
            store.upsert_standing(r)
            upserted += 1
    return upserted, rejected, client.requests_made


def collect_openfootball(store: Store, run_id: int, as_of: str, fetched_at: str) -> tuple[int, int, int]:
    matches, teams, rejects = openfootball.fetch_brasileirao(int(as_of[:4]), as_of, fetched_at)
    for t in teams:
        store.upsert_team(t)
    upserted = rejected = 0
    for m in matches:
        try:
            validate_match(m)
        except ValidationError as e:
            store.log_error(run_id, openfootball.SOURCE, "match", m.id, str(e), m.to_row())
            rejected += 1
            continue
        store.upsert_match(m)
        upserted += 1
    for r in rejects:
        store.log_error(run_id, openfootball.SOURCE, "match", r["id"], r["motivo"], r)
    return upserted, rejected + len(rejects), 1


def build_day(store: Store, day: Date, lookahead: int, now_iso: str) -> dict:
    names = {r["id"]: dict(r) for r in store.db.execute("select * from teams")}
    finished = [r for r in store.finished_matches() if r["kickoff_utc"] < now_iso]
    history_by_comp: dict[str, list[stats.Result]] = defaultdict(list)
    all_history: list[stats.Result] = []
    comps_by_team: dict[str, set[str]] = defaultdict(set)
    for r in finished:
        comps_by_team[r["home_id"]].add(r["competition"])
        comps_by_team[r["away_id"]].add(r["competition"])
        res = stats.Result(r["kickoff_utc"], r["home_id"], r["away_id"], r["home_goals"], r["away_goals"])
        history_by_comp[r["competition"]].append(res)
        all_history.append(res)

    start = datetime.combine(day, time(0), config.BRT)
    window = store.matches_between(utc_iso(start), utc_iso(start + timedelta(days=lookahead + 1)))
    elo_by_comp = {c: stats.Elo.from_history(h) for c, h in history_by_comp.items()}

    def team_block(team_id: str, venue: str) -> dict:
        t = names[team_id]
        block = {"id": team_id, "nome": t["name"]}
        for key, val in (("nome_curto", t["short_name"]), ("sigla", t["tla"]), ("escudo", t["crest_url"])):
            if val:
                block[key] = val
        for key, summary in (
            ("ultimos_5", stats.team_summary(all_history, team_id, 5)),
            ("ultimos_10", stats.team_summary(all_history, team_id, 10)),
            (f"ultimos_10_{venue}", stats.team_summary(all_history, team_id, 10, venue)),
        ):
            if summary:
                block[key] = summary
        if comps_by_team[team_id]:
            # Forma e médias só contam as competições ligadas na configuração: o site precisa dizer isso.
            block["numeros_baseados_em"] = sorted(config.COMPETITIONS.get(c, {}).get("name", c) for c in comps_by_team[team_id])
        return block

    games = []
    for m in window:
        if m["status"] not in ("scheduled", "live", "finished"):
            continue
        comp = m["competition"]
        kickoff = datetime.fromisoformat(m["kickoff_utc"].replace("Z", "+00:00")).astimezone(config.BRT)
        game = {
            "id": m["id"],
            "competicao": config.COMPETITIONS.get(comp, {}).get("name", comp),
            "temporada": m["season"],
            "data": kickoff.date().isoformat(),
            "horario_brasilia": kickoff.strftime("%H:%M"),
            "situacao": m["status"],
            "mandante": team_block(m["home_id"], "casa"),
            "visitante": team_block(m["away_id"], "fora"),
        }
        if m["matchday"]:
            game["rodada"] = m["matchday"]
        if m["status"] == "finished":
            game["placar"] = f"{m['home_goals']}-{m['away_goals']}"
        h2h = stats.head_to_head(all_history, m["home_id"], m["away_id"])
        if h2h:
            for g in h2h["lista"]:
                g["mandante"], g["visitante"] = names[g["mandante"]]["name"], names[g["visitante"]]["name"]
            game["confronto_direto"] = h2h
        table = store.db.execute(
            "select * from standings where competition=? and as_of=(select max(as_of) from standings where competition=?)", (comp, comp)
        ).fetchall()
        rows = {r["team_id"]: r for r in table}
        if m["home_id"] in rows and m["away_id"] in rows:
            game["classificacao"] = {
                side: {k: rows[tid][k] for k in ("position", "points", "played", "won", "drawn", "lost", "goals_for", "goals_against")}
                for side, tid in (("mandante", m["home_id"]), ("visitante", m["away_id"]))
            }
        # Projeção: congelada na primeira vez que o jogo aparece antes do apito; depois só é lida.
        hist = history_by_comp.get(comp, [])
        if m["status"] == "scheduled":
            proj = stats.project(hist, m["home_id"], m["away_id"], elo_by_comp.get(comp))
            if proj:
                p = proj["probabilidades"]
                store.save_projection_once(
                    m["id"], proj["modelo"], now_iso, hist[-1].kickoff if hist else now_iso,
                    (p["mandante"], p["empate"], p["visitante"]),
                    (proj["gols_esperados_modelo"]["mandante"], proj["gols_esperados_modelo"]["visitante"]), proj)
        saved = store.db.execute("select * from projections where match_id=? and model=?", (m["id"], stats.MODEL_NAME)).fetchone()
        if saved:
            game["projecao"] = {**json.loads(saved["inputs"]), "gerada_em": saved["generated_at"],
                                "dados_ate": saved["data_cutoff"], "tipo": "estimado"}
        games.append(game)

    return {
        "dia": day.isoformat(),
        "gerado_em": now_iso,
        "jogos": games,
        "validacao_do_modelo": {c: bt for c, h in history_by_comp.items() if (bt := stats.backtest(h))},
    }


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Coleta diária do Matchday")
    ap.add_argument("--source", choices=["football-data", "openfootball"], default="football-data")
    ap.add_argument("--date", default="today", help="AAAA-MM-DD (horário de Brasília) ou 'today'")
    ap.add_argument("--lookahead-days", type=int, default=7)
    args = ap.parse_args(argv)

    real_now = datetime.now(timezone.utc)
    today_brt = real_now.astimezone(config.BRT).date()
    day = today_brt if args.date == "today" else Date.fromisoformat(args.date)
    # Dia diferente de hoje = simulação: o "agora" vira 09:00 de Brasília daquele dia.
    simulated = day != today_brt
    now = datetime.combine(day, time(9), config.BRT) if simulated else real_now
    now_iso, fetched_at = utc_iso(now), utc_iso(real_now)

    store = Store(config.DB_PATH)
    run_id = store.start_run(fetched_at)
    try:
        collect = collect_openfootball if args.source == "openfootball" else collect_football_data
        upserted, rejected, requests = collect(store, run_id, day.isoformat(), fetched_at)
        store.db.commit()
        payload = build_day(store, day, args.lookahead_days, now_iso)
        payload["fonte"] = args.source
        if simulated:
            payload["simulado"] = True
        feed_path = export_feed.write_feed(store, now_iso)
        out = config.OUTPUT / "daily" / f"{day.isoformat()}.json"
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        store.finish_run(run_id, utc_iso(datetime.now(timezone.utc)), "ok", requests, upserted, rejected)
    except Exception as e:
        store.finish_run(run_id, utc_iso(datetime.now(timezone.utc)), "failed", 0, 0, 0, f"{type(e).__name__}: {e}")
        store.close()
        print(f"FALHOU: {type(e).__name__}: {e}", file=sys.stderr)
        return 1
    store.close()
    print(f"ok: {upserted} gravados, {rejected} rejeitados, {requests} chamadas, {len(payload['jogos'])} jogos no período -> {out}; site: {feed_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
