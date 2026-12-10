"""Configuração do coletor. Adicionar competição = mudar `enabled` para True."""

from __future__ import annotations

import os
from datetime import timedelta, timezone
from pathlib import Path

# Brasil sem horário de verão desde 2019: UTC-3 fixo. Evita depender do pacote tzdata no Windows.
BRT = timezone(timedelta(hours=-3), "America/Sao_Paulo")

ROOT = Path(__file__).parent
OUTPUT = ROOT / "output"
DB_PATH = Path(os.environ.get("MATCHDAY_DB", OUTPUT / "matchday.sqlite"))

FOOTBALL_DATA_BASE = "https://api.football-data.org/v4"
FOOTBALL_DATA_MIN_INTERVAL_S = 6.5  # plano grátis: 10 chamadas por minuto
USER_AGENT = "matchday-collector/0.1 (projeto pessoal)"

# Códigos do football-data.org. Plano grátis cobre as 12 abaixo.
COMPETITIONS: dict[str, dict] = {
    "BSA": {"name": "Brasileirão Série A", "enabled": True},
    "CL": {"name": "UEFA Champions League", "enabled": True},
    "PL": {"name": "Premier League", "enabled": True},
    "PD": {"name": "La Liga", "enabled": True},
    "BL1": {"name": "Bundesliga", "enabled": True},
    "SA": {"name": "Serie A", "enabled": True},
    "FL1": {"name": "Ligue 1", "enabled": True},
    "DED": {"name": "Eredivisie", "enabled": True},
    "PPL": {"name": "Primeira Liga", "enabled": True},
    "ELC": {"name": "Championship", "enabled": True},
    "WC": {"name": "Copa do Mundo", "enabled": True},
    "EC": {"name": "Eurocopa", "enabled": True},
}


def enabled_competitions() -> list[str]:
    return [code for code, c in COMPETITIONS.items() if c["enabled"]]


def football_data_token() -> str | None:
    """Lido de variável de ambiente ou de .env.local na raiz do projeto. Nunca impresso."""
    token = os.environ.get("FOOTBALL_DATA_TOKEN")
    if token:
        return token.strip()
    env_file = ROOT.parent / ".env.local"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            key, _, value = line.partition("=")
            value = value.strip().strip('"').strip("'")
            if key.strip() == "FOOTBALL_DATA_TOKEN" and value and value != "COLE_SUA_CHAVE_AQUI":
                return value
    return None
