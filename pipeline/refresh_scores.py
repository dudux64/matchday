"""Atualiza status e placares do public/data/feed.json, sem mexer em mais nada.

Roda no GitHub Actions a cada 30 minutos, antes do build do site. Não grava nada no repositório:
o feed corrigido vale só para aquele build. Projeções, generatedAt e a lista de jogos não mudam.

Uso: python -X utf8 -m pipeline.refresh_scores [caminho do feed]
Sem token, ou com qualquer erro da API, o feed fica como estava (sai com código 0).
"""

from __future__ import annotations

import json
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from . import config
from .football_data import STATUS_MAP, FootballDataClient, _goals

# O que o site aceita (MatchStatusSchema). Qualquer outro status deixa o jogo como está.
SITE_STATUSES = {"scheduled", "live", "finished"}
MAX_SPAN_DAYS = 10  # limite de intervalo do /matches no plano grátis


def to_brt(dt: datetime) -> str:
    return dt.astimezone(config.BRT).isoformat(timespec="seconds")


def window(generated_at: str, today: date) -> tuple[str, str]:
    """Do dia anterior à coleta semanal até amanhã, no máximo 10 dias."""
    start = datetime.fromisoformat(generated_at).astimezone(timezone.utc).date() - timedelta(days=1)
    end = today + timedelta(days=1)
    start = max(start, end - timedelta(days=MAX_SPAN_DAYS - 1))
    return start.isoformat(), end.isoformat()


def apply(feed: dict, api_matches: list[dict]) -> int:
    """Copia status e placar da API para os jogos que já estão no feed. Devolve quantos mudaram."""
    by_id = {m["id"]: m for m in feed["matches"]}
    changed = 0
    for raw in api_matches:
        m = by_id.get(f"fd-{raw.get('id')}")
        status = STATUS_MAP.get(raw.get("status", ""))
        if m is None or status not in SITE_STATUSES:
            continue
        score = None
        if status in ("live", "finished"):
            hg, ag = _goals(raw.get("score") or {})
            if isinstance(hg, int) and isinstance(ag, int) and hg >= 0 and ag >= 0:
                score = {"home": hg, "away": ag}
            elif status == "finished":
                continue  # encerrado sem placar: não muda nada
        if m["status"] != status or m.get("score") != score:
            m["status"], m["score"] = status, score
            changed += 1
    return changed


def main() -> int:
    path = Path(sys.argv[1] if len(sys.argv) > 1 else config.ROOT.parent / "public" / "data" / "feed.json")
    token = config.football_data_token()
    if not token:
        print("sem token: feed mantido")
        return 0
    feed = json.loads(path.read_text(encoding="utf-8"))
    now = datetime.now(timezone.utc)
    date_from, date_to = window(feed["generatedAt"], now.date())
    try:
        data = FootballDataClient(token).matches_between(date_from, date_to, config.enabled_competitions())
    except Exception as e:  # noqa: BLE001 - qualquer falha da API deixa o feed como estava
        print(f"erro na API ({type(e).__name__}): feed mantido")
        return 0
    changed = apply(feed, data.get("matches") or [])
    feed["lastUpdated"] = to_brt(now)
    path.write_text(json.dumps(feed, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"ok: {date_from} a {date_to}, {changed} jogos com status ou placar novo")
    return 0


if __name__ == "__main__":
    sys.exit(main())
