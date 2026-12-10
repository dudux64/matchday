"""Gravação local em SQLite, no mesmo desenho do esquema do Supabase.

Upsert pela chave da fonte: rodar duas vezes não duplica.
Projeção é congelada: gravada uma vez, antes do apito, e nunca reescrita.
"""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path

from .models import Match, StandingRow, Team

SCHEMA = """
create table if not exists teams (
  id text primary key, name text not null, short_name text, tla text, crest_url text,
  venue text, founded integer, colors text, country text
);
create table if not exists matches (
  id text primary key, competition text not null, season text not null, matchday integer, stage text,
  kickoff_utc text not null, status text not null, home_id text not null references teams(id),
  away_id text not null references teams(id), home_goals integer, away_goals integer,
  ht_home integer, ht_away integer, source text not null, fetched_at text not null
);
create index if not exists matches_kickoff on matches(kickoff_utc);
create table if not exists standings (
  competition text not null, season text not null, as_of text not null, team_id text not null,
  position integer not null, played integer not null, won integer not null, drawn integer not null,
  lost integer not null, goals_for integer not null, goals_against integer not null, points integer not null,
  source text not null, warnings text,
  primary key (competition, season, as_of, team_id)
);
create table if not exists projections (
  match_id text not null references matches(id), model text not null, generated_at text not null,
  data_cutoff text not null, p_home real not null, p_draw real not null, p_away real not null,
  exp_home_goals real, exp_away_goals real, inputs text not null,
  primary key (match_id, model)
);
create table if not exists ingest_runs (
  id integer primary key autoincrement, started_at text not null, finished_at text,
  status text not null, requests_made integer default 0, rows_upserted integer default 0,
  rows_rejected integer default 0, error text
);
create table if not exists ingest_errors (
  id integer primary key autoincrement, run_id integer not null references ingest_runs(id),
  source text not null, entity text not null, external_id text, reason text not null, payload text
);
"""


class Store:
    def __init__(self, path: Path | str):
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        self.db = sqlite3.connect(path)
        self.db.row_factory = sqlite3.Row
        self.db.executescript(SCHEMA)
        cols = {r[1] for r in self.db.execute("pragma table_info(teams)")}
        for col, kind in (("venue", "text"), ("founded", "integer"), ("colors", "text"), ("country", "text")):
            if col not in cols:  # banco criado antes dessas colunas
                self.db.execute(f"alter table teams add column {col} {kind}")

    def close(self) -> None:
        self.db.commit()
        self.db.close()

    # ---- execuções ----
    def start_run(self, started_at: str) -> int:
        cur = self.db.execute("insert into ingest_runs(started_at, status) values (?, 'running')", (started_at,))
        self.db.commit()
        return cur.lastrowid

    def finish_run(self, run_id: int, finished_at: str, status: str, requests: int, upserted: int, rejected: int, error: str | None = None) -> None:
        self.db.execute(
            "update ingest_runs set finished_at=?, status=?, requests_made=?, rows_upserted=?, rows_rejected=?, error=? where id=?",
            (finished_at, status, requests, upserted, rejected, error, run_id),
        )
        self.db.commit()

    def log_error(self, run_id: int, source: str, entity: str, external_id: str | None, reason: str, payload: object = None) -> None:
        self.db.execute(
            "insert into ingest_errors(run_id, source, entity, external_id, reason, payload) values (?,?,?,?,?,?)",
            (run_id, source, entity, external_id, reason, json.dumps(payload, ensure_ascii=False, default=str)[:4000] if payload else None),
        )

    # ---- dados ----
    def upsert_team(self, t: Team) -> None:
        self.db.execute(
            """insert into teams(id, name, short_name, tla, crest_url, venue, founded, colors, country) values (?,?,?,?,?,?,?,?,?)
               on conflict(id) do update set name=excluded.name,
                 short_name=coalesce(excluded.short_name, teams.short_name),
                 tla=coalesce(excluded.tla, teams.tla), crest_url=coalesce(excluded.crest_url, teams.crest_url),
                 venue=coalesce(excluded.venue, teams.venue), founded=coalesce(excluded.founded, teams.founded),
                 colors=coalesce(excluded.colors, teams.colors), country=coalesce(excluded.country, teams.country)""",
            (t.id, t.name, t.short_name, t.tla, t.crest_url, t.venue, t.founded, t.colors, t.country),
        )

    def upsert_match(self, m: Match) -> None:
        row = m.to_row()
        cols = ", ".join(row)
        marks = ", ".join("?" for _ in row)
        updates = ", ".join(f"{k}=excluded.{k}" for k in row if k != "id")
        self.db.execute(f"insert into matches({cols}) values ({marks}) on conflict(id) do update set {updates}", tuple(row.values()))

    def upsert_standing(self, r: StandingRow) -> None:
        self.db.execute(
            """insert into standings values (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
               on conflict(competition, season, as_of, team_id) do update set position=excluded.position,
                 played=excluded.played, won=excluded.won, drawn=excluded.drawn, lost=excluded.lost,
                 goals_for=excluded.goals_for, goals_against=excluded.goals_against, points=excluded.points,
                 source=excluded.source, warnings=excluded.warnings""",
            (r.competition, r.season, r.as_of, r.team_id, r.position, r.played, r.won, r.drawn, r.lost,
             r.goals_for, r.goals_against, r.points, r.source, "; ".join(r.warnings) or None),
        )

    def save_projection_once(self, match_id: str, model: str, generated_at: str, data_cutoff: str, probs: tuple[float, float, float],
                             exp_goals: tuple[float, float] | None, inputs: dict) -> bool:
        """Grava só se ainda não existe e o jogo não começou. Retorna True se gravou."""
        row = self.db.execute("select kickoff_utc from matches where id=?", (match_id,)).fetchone()
        if row is None or row["kickoff_utc"] <= generated_at:
            return False
        cur = self.db.execute(
            "insert or ignore into projections values (?,?,?,?,?,?,?,?,?,?)",
            (match_id, model, generated_at, data_cutoff, *probs, *(exp_goals or (None, None)), json.dumps(inputs, ensure_ascii=False)),
        )
        return cur.rowcount == 1

    # ---- leitura ----
    def finished_matches(self) -> list[sqlite3.Row]:
        return self.db.execute(
            "select * from matches where status='finished' order by kickoff_utc, id").fetchall()

    def matches_between(self, start_utc: str, end_utc: str) -> list[sqlite3.Row]:
        return self.db.execute(
            "select * from matches where kickoff_utc >= ? and kickoff_utc < ? order by kickoff_utc", (start_utc, end_utc)).fetchall()

    def count(self, table: str) -> int:
        return self.db.execute(f"select count(*) from {table}").fetchone()[0]
