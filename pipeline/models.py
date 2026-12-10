"""Formato interno e validação. Registro inválido não é gravado: vira erro registrado."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from datetime import datetime

STATUSES = {"scheduled", "live", "finished", "postponed", "cancelled"}


@dataclass
class Team:
    id: str
    name: str
    short_name: str | None = None
    tla: str | None = None
    crest_url: str | None = None
    venue: str | None = None
    founded: int | None = None
    colors: str | None = None
    country: str | None = None


@dataclass
class Match:
    id: str
    competition: str
    season: str
    matchday: int | None
    stage: str | None
    kickoff_utc: str  # ISO 8601 com Z
    status: str
    home_id: str
    away_id: str
    home_goals: int | None
    away_goals: int | None
    ht_home: int | None
    ht_away: int | None
    source: str
    fetched_at: str

    def to_row(self) -> dict:
        return asdict(self)


@dataclass
class StandingRow:
    competition: str
    season: str
    as_of: str  # AAAA-MM-DD
    team_id: str
    position: int
    played: int
    won: int
    drawn: int
    lost: int
    goals_for: int
    goals_against: int
    points: int
    source: str
    warnings: list[str] = field(default_factory=list)


class ValidationError(ValueError):
    pass


def _parse_utc(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def validate_match(m: Match) -> None:
    if not m.id or not m.home_id or not m.away_id:
        raise ValidationError("id, mandante ou visitante vazio")
    if m.home_id == m.away_id:
        raise ValidationError("mandante igual ao visitante")
    if m.status not in STATUSES:
        raise ValidationError(f"status desconhecido: {m.status}")
    try:
        kickoff = _parse_utc(m.kickoff_utc)
    except ValueError as e:
        raise ValidationError(f"data inválida: {m.kickoff_utc}") from e
    if kickoff.tzinfo is None:
        raise ValidationError("data sem fuso")
    goals = (m.home_goals, m.away_goals)
    if m.status == "finished":
        if any(g is None for g in goals):
            raise ValidationError("jogo encerrado sem placar")
        if any(not isinstance(g, int) or g < 0 or g > 20 for g in goals):
            raise ValidationError(f"placar fora do esperado: {goals}")
        ht = (m.ht_home, m.ht_away)
        if all(h is not None for h in ht) and (ht[0] > goals[0] or ht[1] > goals[1]):
            raise ValidationError("placar do 1º tempo maior que o final")
    elif m.status in {"scheduled", "postponed", "cancelled"} and any(g is not None for g in goals):
        raise ValidationError("placar em jogo que não começou")


def validate_standing(r: StandingRow) -> None:
    if r.position < 1 or r.played < 0:
        raise ValidationError("posição ou jogos inválidos")
    if r.won + r.drawn + r.lost != r.played:
        raise ValidationError("V+E+D diferente de jogos")
    if r.points != 3 * r.won + r.drawn:
        # Pontos retirados por punição existem; guarda, mas avisa.
        r.warnings.append(f"pontos {r.points} != 3V+E {3 * r.won + r.drawn}")
