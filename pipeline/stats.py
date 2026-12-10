"""Cálculos do Matchday a partir de placares observados. Funções puras, sem rede nem banco.

Observado: forma, médias, frequências, confronto direto.
Estimado: Elo, gols esperados pelo modelo, probabilidades 1X2, placar mais provável.
"""

from __future__ import annotations

import math
from collections import defaultdict
from dataclasses import dataclass

MODEL_NAME = "poisson_elo_v1"  # mudar o nome ao mudar parâmetros: projeções antigas ficam comparáveis


@dataclass(frozen=True)
class Result:
    kickoff: str  # ISO UTC; ordena cronologicamente
    home: str
    away: str
    hg: int
    ag: int


def _side(r: Result, team: str) -> tuple[int, int]:
    return (r.hg, r.ag) if r.home == team else (r.ag, r.hg)


def _rate(n: int, total: int) -> float | None:
    return round(n / total, 3) if total else None


def team_summary(results: list[Result], team: str, last: int | None = None, venue: str | None = None) -> dict | None:
    """Resumo de um time. venue: None (todos), 'casa' ou 'fora'. None se não há jogos."""
    games = [r for r in results if team in (r.home, r.away)]
    if venue == "casa":
        games = [r for r in games if r.home == team]
    elif venue == "fora":
        games = [r for r in games if r.away == team]
    if last:
        games = games[-last:]
    if not games:
        return None
    form, gf, ga = [], 0, 0
    for r in games:
        mine, theirs = _side(r, team)
        gf, ga = gf + mine, ga + theirs
        form.append("V" if mine > theirs else "E" if mine == theirs else "D")
    n = len(games)
    totals = [r.hg + r.ag for r in games]
    w, d = form.count("V"), form.count("E")
    return {
        "jogos": n,
        "forma": "".join(form),  # mais antigo -> mais recente
        "vitorias": w, "empates": d, "derrotas": form.count("D"),
        "aproveitamento": round((3 * w + d) / (3 * n), 3),
        "gols_pro": gf, "gols_contra": ga,
        "media_gols_pro": round(gf / n, 2), "media_gols_contra": round(ga / n, 2),
        "mais_de_1_5": _rate(sum(t > 1.5 for t in totals), n),
        "mais_de_2_5": _rate(sum(t > 2.5 for t in totals), n),
        "mais_de_3_5": _rate(sum(t > 3.5 for t in totals), n),
        "ambos_marcam": _rate(sum(r.hg > 0 and r.ag > 0 for r in games), n),
        "sem_sofrer_gol": _rate(sum(_side(r, team)[1] == 0 for r in games), n),
        "nao_marcou": _rate(sum(_side(r, team)[0] == 0 for r in games), n),
    }


def head_to_head(results: list[Result], home: str, away: str, last: int = 10) -> dict | None:
    """Confronto entre o mandante e o visitante do próximo jogo, em qualquer mando. Lista: mais recente primeiro."""
    games = [r for r in results if {r.home, r.away} == {home, away}][-last:]
    if not games:
        return None
    wh = sum(_side(r, home)[0] > _side(r, home)[1] for r in games)
    wa = sum(_side(r, away)[0] > _side(r, away)[1] for r in games)
    return {
        "jogos": len(games), "vitorias_mandante": wh, "vitorias_visitante": wa, "empates": len(games) - wh - wa,
        "lista": [{"data": r.kickoff[:10], "mandante": r.home, "visitante": r.away, "placar": f"{r.hg}-{r.ag}"} for r in reversed(games)],
    }


# ---------- modelos (estimativas) ----------

def poisson_pmf(k: int, lam: float) -> float:
    return math.exp(-lam) * lam**k / math.factorial(k)


def score_matrix(lh: float, la: float, max_goals: int = 10) -> list[list[float]]:
    return [[poisson_pmf(i, lh) * poisson_pmf(j, la) for j in range(max_goals + 1)] for i in range(max_goals + 1)]


def poisson_probs(lh: float, la: float) -> tuple[float, float, float]:
    m = score_matrix(lh, la)
    ph = sum(m[i][j] for i in range(len(m)) for j in range(len(m)) if i > j)
    pd = sum(m[i][i] for i in range(len(m)))
    pa = sum(m[i][j] for i in range(len(m)) for j in range(len(m)) if i < j)
    s = ph + pd + pa
    return ph / s, pd / s, pa / s


def most_likely_score(lh: float, la: float) -> tuple[str, float]:
    m = score_matrix(lh, la, 6)
    i, j = max(((i, j) for i in range(7) for j in range(7)), key=lambda x: m[x[0]][x[1]])
    return f"{i}-{j}", m[i][j]


def poisson_rates(history: list[Result], home: str, away: str, prior_games: int = 5, min_history: int = 30) -> tuple[float, float] | None:
    """Força de ataque/defesa com encolhimento para a média da liga. None se o histórico é curto."""
    if len(history) < min_history:
        return None
    n = len(history)
    lg_home = sum(r.hg for r in history) / n
    lg_away = sum(r.ag for r in history) / n
    if lg_home == 0 or lg_away == 0:
        return None

    def strength(team: str, side: str) -> tuple[float, float]:
        if side == "home":
            g = [r for r in history if r.home == team]
            scored, conceded, base_s, base_c = sum(r.hg for r in g), sum(r.ag for r in g), lg_home, lg_away
        else:
            g = [r for r in history if r.away == team]
            scored, conceded, base_s, base_c = sum(r.ag for r in g), sum(r.hg for r in g), lg_away, lg_home
        k = len(g)
        return ((scored + prior_games * base_s) / ((k + prior_games) * base_s),
                (conceded + prior_games * base_c) / ((k + prior_games) * base_c))

    ha, hd = strength(home, "home")
    aa, ad = strength(away, "away")
    return lg_home * ha * ad, lg_away * aa * hd


class Elo:
    def __init__(self, k: float = 20, home_adv: float = 60):
        self.r: dict[str, float] = defaultdict(lambda: 1500.0)
        self.k, self.home_adv = k, home_adv

    def expected(self, home: str, away: str) -> float:
        return 1 / (1 + 10 ** ((self.r[away] - self.r[home] - self.home_adv) / 400))

    def probs(self, home: str, away: str, draw_rate: float) -> tuple[float, float, float]:
        e = self.expected(home, away)
        return e * (1 - draw_rate), draw_rate, (1 - e) * (1 - draw_rate)

    def update(self, r: Result) -> None:
        e = self.expected(r.home, r.away)
        s = 1.0 if r.hg > r.ag else 0.5 if r.hg == r.ag else 0.0
        delta = self.k * (math.log(abs(r.hg - r.ag) + 1) + 1) * (s - e)
        self.r[r.home] += delta
        self.r[r.away] -= delta

    @classmethod
    def from_history(cls, history: list[Result]) -> "Elo":
        elo = cls()
        for r in history:
            elo.update(r)
        return elo


def project(history: list[Result], home: str, away: str, elo: Elo | None = None) -> dict | None:
    """Projeção do jogo usando só `history` (jogos anteriores ao corte). None se faltar histórico."""
    rates = poisson_rates(history, home, away)
    if rates is None:
        return None
    elo = elo or Elo.from_history(history)
    draw_rate = sum(r.hg == r.ag for r in history) / len(history)
    pp = poisson_probs(*rates)
    pe = elo.probs(home, away, draw_rate)
    probs = tuple((a + b) / 2 for a, b in zip(pp, pe))
    score, score_p = most_likely_score(*rates)
    return {
        "modelo": MODEL_NAME,
        "probabilidades": {"mandante": round(probs[0], 3), "empate": round(probs[1], 3), "visitante": round(probs[2], 3)},
        "gols_esperados_modelo": {"mandante": round(rates[0], 2), "visitante": round(rates[1], 2)},
        "placar_mais_provavel": score, "placar_mais_provavel_prob": round(score_p, 3),
        "elo": {"mandante": round(elo.r[home]), "visitante": round(elo.r[away])},
        "jogos_no_historico": len(history),
    }


def brier(p: tuple[float, float, float], r: Result) -> float:
    o = (1, 0, 0) if r.hg > r.ag else (0, 1, 0) if r.hg == r.ag else (0, 0, 1)
    return sum((a - b) ** 2 for a, b in zip(p, o))


def backtest(results: list[Result], warmup: int = 60) -> dict | None:
    """Walk-forward: cada jogo previsto só com os anteriores. Compara com referências ingênuas."""
    elo, scores = Elo(), defaultdict(list)
    for i, r in enumerate(results):
        hist = results[:i]
        if i >= warmup:
            n = len(hist)
            hw = sum(x.hg > x.ag for x in hist) / n
            dr = sum(x.hg == x.ag for x in hist) / n
            proj = project(hist, r.home, r.away, elo)
            if proj:
                p = proj["probabilidades"]
                scores["matchday"].append(brier((p["mandante"], p["empate"], p["visitante"]), r))
                scores["frequencia_da_liga"].append(brier((hw, dr, 1 - hw - dr), r))
                scores["uniforme"].append(brier((1 / 3, 1 / 3, 1 / 3), r))
        elo.update(r)
    n = len(scores["matchday"])
    if not n:
        return None
    return {"jogos_avaliados": n, "brier": {k: round(sum(v) / n, 4) for k, v in scores.items()},
            "observacao": "Brier menor é melhor. Uniforme = chutar 1/3 para cada resultado."}
