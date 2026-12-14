"use client";

import { useNow } from "@/lib/client-state";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Crest } from "@/components/crest";
import { EmptyState, ErrorState, Figures, Loading, Page, PageHeader, Panel, Segmented, Skel } from "@/components/md/blocks";
import { BingoPanel, BingoReviewPanel } from "@/components/md/bingo-panel";
import { OutcomeBar } from "@/components/md/football";
import { MatchRow, MatchStatus } from "@/components/md/match-row";
import { Stagger, StaggerItem } from "@/components/md/motion";
import { AnimatedNumber } from "@/components/md/numbers";
import type { Match, Projection, Team } from "@/lib/contracts";
import { capitalize, fmtLongDate, fmtNum, fmtPct, fmtTime } from "@/lib/format";
import { usePreferences } from "@/lib/preferences";
import { useAnalyses, useCompetitionMap, useCompetitions, useMatchesByDate, useMeta, useProjections, useTeamMap } from "@/lib/queries";
import { useQueryParams, useSelectedDate } from "@/lib/use-selected-date";
import { cn } from "cn";
import { DATA_SOURCE } from "@/lib/data";

export type Period = "todos" | "tarde" | "noite";
const PERIODS: { value: Period; label: string }[] = [
  { value: "todos", label: "Todos" },
  { value: "tarde", label: "Até 18h" },
  { value: "noite", label: "Após 18h" },
];

export function hourOf(iso: string) {
  return Number(fmtTime(iso).slice(0, 2));
}

export function filterMatches(ms: Match[], f: { comp: string; period: Period; team: string }) {
  return ms.filter((m) => {
    if (f.comp && m.competitionId !== f.comp) return false;
    if (f.team && m.homeTeamId !== f.team && m.awayTeamId !== f.team) return false;
    if (f.period === "tarde" && hourOf(m.kickoff) >= 18) return false;
    if (f.period === "noite" && hourOf(m.kickoff) < 18) return false;
    return true;
  });
}

const selectCls =
  "h-9 rounded-md border border-rule bg-surface px-2.5 pr-8 text-[13px] text-ink outline-none transition-colors hover:border-control focus-visible:border-brand appearance-none bg-[length:14px] bg-[right_8px_center] bg-no-repeat";
const chevron = { backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%238d9098' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" };

export function FilterSelect({ label, value, onChange, children, className }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("relative", className)}>
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={cn(selectCls, "w-full")} style={chevron}>
        {children}
      </select>
    </label>
  );
}

function interest(p: Projection | undefined, fav: boolean) {
  if (!p) return 0;
  return 1 - Math.abs(p.outcome.home - p.outcome.away) + (p.expectedGoals.home + p.expectedGoals.away) / 4 + (fav ? 2 : 0);
}

function FeaturedCard({ match, home, away, p }: { match: Match; home?: Team; away?: Team; p?: Projection }) {
  const comps = useCompetitionMap();
  const top = p?.topScores[0];
  return (
    <Link
      href={`/partida/${match.id}`}
      className="group flex h-full flex-col gap-4 rounded-lg border border-rule bg-surface p-4 transition-[border-color,transform] duration-200 hover:-translate-y-px hover:border-control"
    >
      <div className="flex items-center justify-between gap-2 text-xs text-faint">
        <span className="truncate">{comps.get(match.competitionId)?.shortName}{match.round ? ` · Rodada ${match.round}` : ""}</span>
        {match.status !== "scheduled" && <MatchStatus match={match} />}
      </div>
      {/* Scoreboard: the two clubs face each other across the kickoff time (or the score). */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
        <div className="flex min-w-0 flex-col items-start gap-2">
          {home && <Crest crest={home.crest} size={40} />}
          <span className="display w-full truncate text-[21px] leading-6 font-semibold text-ink">{home?.shortName}</span>
        </div>
        <div className="flex flex-col items-center">
          <span className="display num text-[32px] leading-8 font-bold text-ink">{match.score ? `${match.score.home}–${match.score.away}` : fmtTime(match.kickoff)}</span>
          <span className="mt-1 text-[11px] text-faint">{match.score ? (match.status === "finished" ? "final" : "parcial") : "Brasília"}</span>
        </div>
        <div className="flex min-w-0 flex-col items-end gap-2">
          {away && <Crest crest={away.crest} size={40} />}
          <span className="display w-full truncate text-right text-[21px] leading-6 font-semibold text-ink">{away?.shortName}</span>
        </div>
      </div>
      {p ? (
        <>
          <OutcomeBar outcome={p.outcome} size="md" labels={[home?.shortName ?? "Mandante", "Empate", away?.shortName ?? "Visitante"]} />
          <div className="mt-auto flex items-center justify-between border-t border-rule pt-3 text-xs text-subtle">
            <span className="num">
              Gols esperados <span className="font-medium text-ink">{fmtNum(p.expectedGoals.home, 2)}–{fmtNum(p.expectedGoals.away, 2)}</span>
            </span>
            {top && (
              <span className="num">
                Placar provável <span className="font-medium text-ink">{top.home}–{top.away}</span>
              </span>
            )}
          </div>
        </>
      ) : (
        <Skel className="h-8 w-full" />
      )}
    </Link>
  );
}

function TrendRow({ label, match, value, sub, teams }: { label: string; match: Match; value: number; sub?: string; teams: Map<string, Team> }) {
  const h = teams.get(match.homeTeamId);
  const a = teams.get(match.awayTeamId);
  return (
    <li>
      <Link href={`/partida/${match.id}`} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-raised/60">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-faint">{label}</p>
          <p className="truncate text-[13.5px] text-ink">
            {h?.shortName} × {a?.shortName}
          </p>
        </div>
        <div className="w-[76px] shrink-0 text-right">
          <p className="num text-[14px] font-semibold text-ink">{fmtPct(value)}</p>
          {sub && <p className="num text-[11px] text-faint">{sub}</p>}
          <div className="mt-1 h-1 rounded-full bg-raised">
            <div className="h-full rounded-full bg-brand" style={{ width: `${Math.round(value * 100)}%` }} />
          </div>
        </div>
      </Link>
    </li>
  );
}

export function OverviewView() {
  const { date, today, isToday } = useSelectedDate();
  const { params, set } = useQueryParams();
  const comp = params.get("liga") ?? "";
  const team = params.get("clube") ?? "";
  const period = (params.get("periodo") as Period | null) ?? "todos";
  const [showAll] = useState(false);

  const { prefs } = usePreferences();
  const meta = useMeta();
  const comps = useCompetitions();
  const teams = useTeamMap();
  const matchesQ = useMatchesByDate(date);
  const all = useMemo(() => matchesQ.data ?? [], [matchesQ.data]);
  const matches = useMemo(() => filterMatches(all, { comp, period, team }), [all, comp, period, team]);
  const projQ = useProjections(all.map((m) => m.id));
  const proj = useMemo(() => projQ.data ?? {}, [projQ.data]);
  const now = useNow();

  const isPast = date < today;
  // Demo publishes analyses on the day; the real feed writes them for the whole week at collection.
  const analysedIds = DATA_SOURCE !== "demo" || date <= today ? matches.map((m) => m.id) : [];
  const analyses = useAnalyses(analysedIds.slice(0, 8));

  const teamsToday = useMemo(() => {
    const ids = new Set(all.flatMap((m) => [m.homeTeamId, m.awayTeamId]));
    return [...ids].map((id) => teams.get(id)).filter(Boolean).sort((a, b) => a!.name.localeCompare(b!.name)) as Team[];
  }, [all, teams]);

  const featured = useMemo(
    () => [...matches].sort((a, b) => interest(proj[b.id], prefs.favoriteMatches.includes(b.id)) - interest(proj[a.id], prefs.favoriteMatches.includes(a.id))).slice(0, 3),
    [matches, proj, prefs.favoriteMatches],
  );

  const trends = useMemo(() => {
    const withP = matches.filter((m) => proj[m.id]);
    if (!withP.length) return [];
    const by = (f: (p: Projection) => number) => withP.reduce((best, m) => (f(proj[m.id]) > f(proj[best.id]) ? m : best), withP[0]);
    const goals = by((p) => p.over25);
    const fav = by((p) => Math.max(p.outcome.home, p.outcome.away));
    const btts = by((p) => p.btts);
    const even = by((p) => -Math.abs(p.outcome.home - p.outcome.away));
    const pf = proj[fav.id];
    return [
      { label: "Mais de 2,5 gols", match: goals, value: proj[goals.id].over25, sub: `${fmtNum(proj[goals.id].expectedGoals.home + proj[goals.id].expectedGoals.away, 1)} gols esp.` },
      { label: `Maior favorito: ${pf.outcome.home >= pf.outcome.away ? teams.get(fav.homeTeamId)?.shortName ?? "" : teams.get(fav.awayTeamId)?.shortName ?? ""}`, match: fav, value: Math.max(pf.outcome.home, pf.outcome.away) },
      { label: "Ambos marcam", match: btts, value: proj[btts.id].btts },
      { label: "Mais equilibrado: empate", match: even, value: proj[even.id].outcome.draw },
    ];
  }, [matches, proj, teams]);

  const live = all.filter((m) => m.status === "live").length;
  const finished = all.filter((m) => m.status === "finished").length;
  // Matches that kicked off before the first collection have no projection (it is never made after kickoff).
  const projected = matches.filter((m) => proj[m.id]);
  const xgAvg = projected.length ? projected.reduce((s, m) => s + proj[m.id].expectedGoals.home + proj[m.id].expectedGoals.away, 0) / projected.length : null;
  const readyAnalyses = analyses.filter((a) => a.data && Date.parse(a.data.generatedAt) <= now);
  const compsToday = new Set(matches.map((m) => m.competitionId)).size;

  const grouped = useMemo(() => {
    const g = new Map<string, Match[]>();
    for (const m of matches) g.set(m.competitionId, [...(g.get(m.competitionId) ?? []), m]);
    return [...g.entries()];
  }, [matches]);
  const compMap = useCompetitionMap();
  const filtersOn = !!(comp || team || period !== "todos");

  return (
    <Page>
      <PageHeader
        title="Visão geral"
        description={
          <span className="num">
            {capitalize(fmtLongDate(date))}
            {meta.data && <span className="text-faint"> · atualizado às {fmtTime(meta.data.lastUpdated)}</span>}
          </span>
        }
      />

      <div className="mt-5 flex flex-wrap items-center gap-2" role="group" aria-label="Filtros">
        <FilterSelect label="Competição" value={comp} onChange={(v) => set({ liga: v })} className="min-w-[170px] flex-1 sm:flex-none">
          <option value="">Todas as competições</option>
          {comps.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect label="Clube" value={team} onChange={(v) => set({ clube: v })} className="min-w-[160px] flex-1 sm:flex-none">
          <option value="">Todos os clubes</option>
          {teamsToday.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </FilterSelect>
        <Segmented label="Horário" value={period} onChange={(v) => set({ periodo: v === "todos" ? null : v })} options={PERIODS} />
        {filtersOn && (
          <button type="button" onClick={() => set({ liga: null, clube: null, periodo: null })} className="h-9 rounded-md px-2.5 text-[13px] font-medium text-brand hover:bg-raised">
            Limpar filtros
          </button>
        )}
      </div>

      {matchesQ.isError ? (
        <ErrorState className="mt-5" onRetry={() => matchesQ.refetch()} />
      ) : (
        <Stagger className="mt-5 flex flex-col gap-5">
          <StaggerItem>
            {matchesQ.isPending ? (
              <Skel className="h-[86px] w-full rounded-lg" />
            ) : (
              <Figures
                items={[
                  { label: "Jogos no dia", value: <AnimatedNumber value={matches.length} />, sub: filtersOn ? `de ${all.length} no total` : live ? `${live} ao vivo agora` : finished ? `${finished} encerrados` : "nenhum iniciado" },
                  { label: "Competições", value: <AnimatedNumber value={compsToday} />, sub: `${comps.data?.length ?? "—"} acompanhadas` },
                  {
                    label: "Análises prontas",
                    value: DATA_SOURCE === "demo" ? (date > today ? "—" : <AnimatedNumber value={readyAnalyses.length} />) : <AnimatedNumber value={projected.length} />,
                    sub: DATA_SOURCE === "demo" ? (date > today ? "saem às 9h do dia do jogo" : isPast ? "do dia selecionado" : "publicadas às 9h") : "geradas na coleta da semana",
                  },
                  { label: "Gols esperados por jogo", value: xgAvg === null ? "—" : <AnimatedNumber value={xgAvg} format={(n) => fmtNum(n, 2)} />, sub: projected.length && projected.length < matches.length ? `modelo, ${projected.length} jogos com projeção` : "segundo o modelo" },
                ]}
              />
            )}
          </StaggerItem>

          {matchesQ.isPending ? (
            <StaggerItem className="grid gap-3 xl:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <Skel key={i} className="h-[196px] rounded-lg" />
              ))}
            </StaggerItem>
          ) : matches.length === 0 ? (
            <StaggerItem>
              <Panel>
                <EmptyState
                  title={all.length ? "Nenhum jogo com esses filtros" : "Sem jogos neste dia"}
                  hint={all.length ? "Tente outra competição, clube ou horário." : "Use as setas da data no topo para ver outros dias. Os campeonatos jogam principalmente no fim de semana e às terças e quartas."}
                  action={
                    all.length ? (
                      <button type="button" onClick={() => set({ liga: null, clube: null, periodo: null })} className="h-8 rounded-md border border-rule px-3 text-[13px] font-medium hover:bg-raised">
                        Limpar filtros
                      </button>
                    ) : undefined
                  }
                />
              </Panel>
            </StaggerItem>
          ) : (
            <>
              <StaggerItem as="section" className="flex flex-col gap-3">
                <div className="flex items-baseline justify-between">
                  <h2 className="text-[15px] font-semibold text-ink">Em destaque</h2>
                  <span className="text-xs text-faint">equilíbrio, gols esperados e seus favoritos</span>
                </div>
                <div className="grid gap-3 xl:grid-cols-3">
                  {featured.map((m) => (
                    <FeaturedCard key={m.id} match={m} home={teams.get(m.homeTeamId)} away={teams.get(m.awayTeamId)} p={proj[m.id]} />
                  ))}
                </div>
              </StaggerItem>

              <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
                <StaggerItem>
                  <Panel
                    title={isToday ? "Jogos de hoje" : "Jogos do dia"}
                    aside={
                      <Link href={`/jogos${date !== today ? `?data=${date}` : ""}`} className="inline-flex items-center gap-1 font-medium text-brand hover:underline">
                        Ver todos <ArrowRight className="size-3.5" />
                      </Link>
                    }
                    bodyClassName="p-0"
                  >
                    {grouped.map(([cid, ms]) => (
                      <div key={cid} className="border-b border-rule last:border-b-0">
                        <p className="px-4 pt-3 pb-1 text-xs font-medium text-faint">{compMap.get(cid)?.name}</p>
                        <ul className="divide-y divide-rule">
                          {(showAll ? ms : ms.slice(0, 6)).map((m) => (
                            <li key={m.id}>
                              <MatchRow match={m} home={teams.get(m.homeTeamId)} away={teams.get(m.awayTeamId)} projection={proj[m.id]} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </Panel>
                </StaggerItem>

                <div className="flex flex-col gap-5">
                  <StaggerItem>
                    {projQ.isPending ? <Loading rows={5} className="p-4" /> : <BingoPanel matches={matches} proj={proj} teams={teams} />}
                  </StaggerItem>
                  <StaggerItem>
                    <BingoReviewPanel date={date} teams={teams} />
                  </StaggerItem>
                  <StaggerItem>
                    <Panel title="Tendências do dia" aside="segundo o modelo" bodyClassName="p-0">
                      {projQ.isPending ? (
                        <Loading rows={4} className="p-4" />
                      ) : (
                        <ul className="divide-y divide-rule">
                          {trends.map((t) => (
                            <TrendRow key={t.label} {...t} teams={teams} />
                          ))}
                        </ul>
                      )}
                    </Panel>
                  </StaggerItem>
                  <StaggerItem>
                    <Panel title="Últimas análises" aside={DATA_SOURCE === "demo" ? <span>Demonstração</span> : <span>texto por regras</span>} bodyClassName="p-0">
                      {date > today ? (
                        <EmptyState className="px-4" title="Ainda não publicadas" hint="As análises deste dia saem às 9h da manhã do dia de cada jogo." />
                      ) : analyses.some((a) => a.isPending) ? (
                        <Loading rows={3} className="p-4" />
                      ) : readyAnalyses.length === 0 ? (
                        <EmptyState className="px-4" title="Ainda não publicadas" hint="As análises de hoje saem às 9h." />
                      ) : (
                        <ul className="divide-y divide-rule">
                          {readyAnalyses.slice(0, 4).map(({ data: a }) => {
                            const m = all.find((x) => x.id === a!.matchId)!;
                            return (
                              <li key={a!.matchId}>
                                <Link href={`/partida/${a!.matchId}?aba=analise`} className="block px-4 py-3 transition-colors hover:bg-raised/60">
                                  <p className="text-[13.5px] font-medium leading-5 text-ink">{a!.headline}</p>
                                  <p className="num mt-1 text-xs text-faint">
                                    {teams.get(m.homeTeamId)?.shortName} × {teams.get(m.awayTeamId)?.shortName} · publicada às {fmtTime(a!.generatedAt)}
                                  </p>
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </Panel>
                  </StaggerItem>
                </div>
              </div>
            </>
          )}
        </Stagger>
      )}
    </Page>
  );
}
