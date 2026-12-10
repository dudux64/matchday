"use client";

import { ChevronDown, MapPin, Search, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { Crest } from "@/components/crest";
import { EmptyState, ErrorState, Page, PageHeader, Segmented, Skel } from "@/components/md/blocks";
import { FavoriteButton, FormStrip, OutcomeBar } from "@/components/md/football";
import { MatchStatus } from "@/components/md/match-row";
import { Stagger, StaggerItem } from "@/components/md/motion";
import { Switch } from "@/components/ui/switch";
import type { Competition, Match, Projection, Team } from "@/lib/contracts";
import { formOf, resultLetter, matchLabel } from "@/lib/football";
import { capitalize, fmtDayMonth, fmtLongDate, fmtNum, fmtPct } from "@/lib/format";
import { usePreferences } from "@/lib/preferences";
import { useCompetitions, useForm, useHeadToHead, useMatchesByDate, useProjections, useTeamMap } from "@/lib/queries";
import { useQueryParams, useSelectedDate } from "@/lib/use-selected-date";
import { cn } from "cn";
import { FilterSelect, filterMatches, type Period } from "./overview";
import { DATA_SOURCE } from "@/lib/data";

function normalise(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function TeamCell({ team, form, score, bold }: { team?: Team; form?: ReturnType<typeof formOf>; score: number | null; bold: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      {team ? <Crest crest={team.crest} size={20} /> : <span className="size-5" />}
      <span className={cn("min-w-0 truncate text-[14px] text-ink", bold && "font-semibold")}>{team?.name ?? "…"}</span>
      {form && <FormStrip results={form} size="sm" className="ml-1 hidden shrink-0 md:inline-flex" />}
      {score !== null && <span className={cn("num ml-auto pl-2 text-[15px] font-semibold", bold ? "text-ink" : "text-subtle")}>{score}</span>}
    </div>
  );
}

function Indicator({ label, value, title }: { label: string; value: React.ReactNode; title?: string }) {
  return (
    <div className="flex flex-col" title={title}>
      <span className="num text-[13px] font-medium text-ink">{value}</span>
      <span className="text-[11px] text-faint">{label}</span>
    </div>
  );
}

function Expanded({ match, home, away, p }: { match: Match; home?: Team; away?: Team; p?: Projection }) {
  const h2h = useHeadToHead(match.homeTeamId, match.awayTeamId, 5);
  return (
    <div className="grid gap-4 border-t border-rule bg-raised/40 px-4 py-4 sm:grid-cols-3 sm:px-5">
      <div>
        <p className="mb-2 text-xs font-medium text-faint">Placares mais prováveis</p>
        {p ? (
          <ul className="flex flex-col gap-1.5">
            {p.topScores.slice(0, 3).map((s) => (
              <li key={`${s.home}-${s.away}`} className="num flex items-center gap-3 text-[13px]">
                <span className="w-9 font-semibold text-ink">
                  {s.home}–{s.away}
                </span>
                <span className="h-1.5 flex-1 rounded-full bg-raised">
                  <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.min(100, s.p * 400)}%` }} />
                </span>
                <span className="w-9 text-right text-subtle">{fmtPct(s.p)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Skel className="h-16" />
        )}
      </div>
      <div>
        <p className="mb-2 text-xs font-medium text-faint">Últimos confrontos</p>
        {h2h.isPending ? (
          <Skel className="h-16" />
        ) : !h2h.data?.length ? (
          <p className="text-[13px] text-subtle">Sem confrontos nas três últimas temporadas.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {h2h.data.map((m) => {
              const r = resultLetter(m, match.homeTeamId);
              return (
                <li key={m.id} className="num flex items-center gap-2 text-[13px]">
                  <span className="w-12 text-faint">{fmtDayMonth(m.kickoff)}</span>
                  <span className={cn("size-1.5 rounded-full", r === "V" ? "bg-win" : r === "E" ? "bg-draw" : "bg-loss")} aria-hidden />
                  <span className="truncate text-ink">
                    {m.homeTeamId === match.homeTeamId ? home?.shortName : away?.shortName} {m.score?.home}–{m.score?.away}{" "}
                    {m.awayTeamId === match.awayTeamId ? away?.shortName : home?.shortName}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="flex flex-col justify-between gap-3">
        <div className="text-[13px] text-subtle">
          {match.venue && (
            <p className="flex items-center gap-1.5">
              <MapPin className="size-3.5 text-faint" aria-hidden />
              {match.venue}
            </p>
          )}
          {p && (
            <p className="mt-1.5">
              Confiança do modelo: <span className="font-medium text-ink">{p.confidence}</span>
            </p>
          )}
        </div>
        <Link href={`/partida/${match.id}`} className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-3 text-[13px] font-medium text-primary-foreground transition-opacity hover:opacity-90">
          Abrir análise completa
        </Link>
      </div>
    </div>
  );
}

function MatchCard({ match, home, away, p }: { match: Match; home?: Team; away?: Team; p?: Projection }) {
  const [open, setOpen] = useState(false);
  const { prefs } = usePreferences();
  const hf = useForm(match.homeTeamId, match.kickoff);
  const af = useForm(match.awayTeamId, match.kickoff);
  const s = match.score;
  const done = match.status === "finished";
  const detailId = `detalhe-${match.id}`;
  return (
    <li className="border-b border-rule last:border-b-0">
      <div className="md-row flex items-center gap-3 px-4 py-3 sm:gap-5 sm:px-5">
        <div className="w-[58px] shrink-0">
          <MatchStatus match={match} />
          {match.round && <p className="mt-0.5 hidden truncate text-[11px] text-faint sm:block">Rod. {match.round}</p>}
        </div>
        <Link href={`/partida/${match.id}`} className="flex min-w-0 flex-1 flex-col gap-1.5 rounded-sm" aria-label={`Abrir análise: ${matchLabel(home, away, true)}`}>
          <TeamCell team={home} form={formOf(hf.data, match.homeTeamId)} score={s ? s.home : null} bold={done && !!s && s.home > s.away} />
          <TeamCell team={away} form={formOf(af.data, match.awayTeamId)} score={s ? s.away : null} bold={done && !!s && s.away > s.home} />
        </Link>
        {p && prefs.showProbabilities && (
          <div className="hidden w-[168px] shrink-0 lg:block">
            <OutcomeBar outcome={p.outcome} size="sm" />
          </div>
        )}
        {p && (
          <div className="hidden shrink-0 gap-5 xl:flex">
            <Indicator label="gols esp." value={`${fmtNum(p.expectedGoals.home, 1)}–${fmtNum(p.expectedGoals.away, 1)}`} title="Gols esperados pelo modelo" />
            <Indicator label="+2,5 gols" value={fmtPct(p.over25)} />
            <Indicator label="ambos marcam" value={fmtPct(p.btts)} />
          </div>
        )}
        <div className="flex shrink-0 items-center">
          <FavoriteButton kind="favoriteMatches" id={match.id} label={matchLabel(home, away)} size="sm" />
          <button
            type="button"
            aria-expanded={open}
            aria-controls={detailId}
            aria-label={open ? "Fechar detalhes" : "Ver detalhes"}
            onClick={() => setOpen((v) => !v)}
            className="grid size-7 place-items-center rounded-md text-faint transition-colors hover:bg-raised hover:text-ink"
          >
            <motion.span animate={{ rotate: open ? 180 : 0 }} className="grid place-items-center">
              <ChevronDown className="size-4" />
            </motion.span>
          </button>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={detailId}
            key="d"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.26, ease: [0.2, 0, 0, 1] }}
            className="overflow-hidden"
          >
            <Expanded match={match} home={home} away={away} p={p} />
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

export function MatchesView() {
  const { date } = useSelectedDate();
  const { params, set } = useQueryParams();
  const comp = params.get("liga") ?? "";
  const period = (params.get("periodo") as Period | null) ?? "todos";
  const onlyFav = params.get("favoritos") === "1";
  const [query, setQuery] = useState(params.get("q") ?? "");
  const q = useDeferredValue(query);

  const { prefs, hydrated } = usePreferences();
  const comps = useCompetitions();
  const teams = useTeamMap();
  const matchesQ = useMatchesByDate(date);
  const all = useMemo(() => matchesQ.data ?? [], [matchesQ.data]);
  const proj = useProjections(all.map((m) => m.id)).data ?? {};

  const filtered = useMemo(() => {
    let ms = filterMatches(all, { comp, period, team: "" });
    if (q.trim()) {
      const n = normalise(q.trim());
      ms = ms.filter((m) => {
        const h = teams.get(m.homeTeamId);
        const a = teams.get(m.awayTeamId);
        return normalise(`${h?.name} ${h?.city ?? ""} ${a?.name} ${a?.city ?? ""} ${m.venue ?? ""}`).includes(n);
      });
    }
    if (onlyFav && hydrated) ms = ms.filter((m) => prefs.favoriteMatches.includes(m.id) || prefs.favoriteTeams.includes(m.homeTeamId) || prefs.favoriteTeams.includes(m.awayTeamId));
    return ms;
  }, [all, comp, period, q, teams, onlyFav, hydrated, prefs.favoriteMatches, prefs.favoriteTeams]);

  const groups = useMemo(() => {
    const byComp = new Map<string, Match[]>();
    for (const m of filtered) byComp.set(m.competitionId, [...(byComp.get(m.competitionId) ?? []), m]);
    const order = (c: string) => (prefs.favoriteCompetitions.includes(c) ? 0 : 1);
    return [...byComp.entries()]
      .map(([id, ms]) => ({ comp: comps.data?.find((c) => c.id === id), ms }))
      .filter((g): g is { comp: Competition; ms: Match[] } => !!g.comp)
      .sort((a, b) => order(a.comp.id) - order(b.comp.id) || a.comp.name.localeCompare(b.comp.name));
  }, [filtered, comps.data, prefs]);

  const filtersOn = !!(comp || period !== "todos" || onlyFav || q);

  return (
    <Page>
      <PageHeader
        title="Jogos do dia"
        description={
          <span className="num">
            {capitalize(fmtLongDate(date))} · {matchesQ.isPending ? "…" : `${all.length} ${all.length === 1 ? "jogo" : "jogos"}`}
          </span>
        }
      />

      <div className="mt-5 flex flex-wrap items-center gap-2" role="group" aria-label="Filtros">
        <label className="relative flex h-9 min-w-[220px] flex-1 items-center sm:max-w-[300px]">
          <Search className="pointer-events-none absolute left-2.5 size-4 text-faint" aria-hidden />
          <span className="sr-only">Buscar nos jogos do dia</span>
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              set({ q: e.target.value || null });
            }}
            placeholder="Clube, cidade ou estádio"
            className="h-9 w-full rounded-md border border-rule bg-surface pr-8 pl-8 text-[13px] text-ink outline-none placeholder:text-faint hover:border-control focus-visible:border-brand [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              aria-label="Limpar busca"
              onClick={() => {
                setQuery("");
                set({ q: null });
              }}
              className="absolute right-1.5 grid size-6 place-items-center rounded text-faint hover:text-ink"
            >
              <X className="size-3.5" />
            </button>
          )}
        </label>
        <FilterSelect label="Competição" value={comp} onChange={(v) => set({ liga: v })} className="min-w-[170px] flex-1 sm:flex-none">
          <option value="">Todas as competições</option>
          {comps.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </FilterSelect>
        <Segmented
          label="Horário"
          value={period}
          onChange={(v) => set({ periodo: v === "todos" ? null : v })}
          options={[
            { value: "todos", label: "Todos" },
            { value: "tarde", label: "Até 18h" },
            { value: "noite", label: "Após 18h" },
          ]}
        />
        <label className="flex h-9 items-center gap-2 rounded-md px-2 text-[13px] text-subtle">
          <Switch checked={onlyFav} onCheckedChange={(v) => set({ favoritos: v ? "1" : null })} aria-label="Só favoritos" />
          Só favoritos
        </label>
      </div>

      <div className="mt-5">
        {matchesQ.isError ? (
          <ErrorState onRetry={() => matchesQ.refetch()} />
        ) : matchesQ.isPending ? (
          <div className="flex flex-col gap-4">
            {[0, 1].map((i) => (
              <div key={i} className="rounded-lg border border-rule bg-surface">
                <Skel className="m-4 h-4 w-40" />
                {[0, 1, 2].map((j) => (
                  <Skel key={j} className="mx-4 mb-4 h-[46px]" />
                ))}
              </div>
            ))}
          </div>
        ) : groups.length === 0 ? (
          <div className="rounded-lg border border-rule bg-surface px-4">
            <EmptyState
              title={all.length ? "Nenhum jogo encontrado" : "Sem jogos neste dia"}
              hint={
                all.length
                  ? onlyFav
                    ? "Nenhum jogo favorito neste dia. Marque jogos ou clubes com a estrela."
                    : "Revise a busca ou os filtros."
                  : "Use as setas da data no topo para navegar entre os dias."
              }
              action={
                filtersOn ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      set({ liga: null, periodo: null, favoritos: null, q: null });
                    }}
                    className="h-8 rounded-md border border-rule px-3 text-[13px] font-medium hover:bg-raised"
                  >
                    Limpar filtros
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <Stagger className="flex flex-col gap-4">
            {groups.map(({ comp: c, ms }) => (
              <StaggerItem key={c.id} as="section">
                <div className="overflow-hidden rounded-lg border border-rule bg-surface">
                  <div className="flex items-center justify-between gap-3 border-b border-rule px-4 py-2.5 sm:px-5">
                    <div className="flex min-w-0 items-baseline gap-2">
                      <h2 className="truncate text-[13.5px] font-semibold text-ink">{c.name}</h2>
                      <span className="truncate text-xs text-faint">{c.country}</span>
                    </div>
                    <span className="num shrink-0 text-xs text-faint">
                      {ms.length} {ms.length === 1 ? "jogo" : "jogos"}
                    </span>
                  </div>
                  <ul>
                    {ms.map((m) => (
                      <MatchCard key={m.id} match={m} home={teams.get(m.homeTeamId)} away={teams.get(m.awayTeamId)} p={proj[m.id]} />
                    ))}
                  </ul>
                </div>
              </StaggerItem>
            ))}
            <p className="text-xs text-faint">
              Probabilidades e gols esperados vêm do modelo {DATA_SOURCE === "demo" ? "de demonstração" : "do Matchday (Poisson + Elo)"} e consideram só jogos anteriores ao início da partida.
            </p>
          </Stagger>
        )}
      </div>
    </Page>
  );
}
