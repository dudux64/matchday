"use client";

import { Check, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { Crest } from "@/components/crest";
import { EmptyState, ErrorState, Figures, Loading, Page, PageHeader, Panel } from "@/components/md/blocks";
import { OutcomeBar } from "@/components/md/football";
import type { HistoricalResult, Outcome } from "@/lib/contracts";
import { DATA_SOURCE, addDays, todayISO } from "@/lib/data";
import { capitalize, fmtNum, fmtPct, fmtShortNumeric } from "@/lib/format";
import { useCompetitions, useHistory, useMatchCalendar, useTeamMap } from "@/lib/queries";
import { useQueryParams } from "@/lib/use-selected-date";
import { cn } from "cn";
import { FilterSelect } from "./overview";

const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`;
function monthEnd(iso: string) {
  const [y, m] = iso.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${iso.slice(0, 7)}-${String(last).padStart(2, "0")}`;
}
function shiftMonth(iso: string, delta: number) {
  const [y, m] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`;
}
const monthLabel = (iso: string) => capitalize(new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${iso}T12:00:00Z`)));

function MonthStrip({ month, day, onDay, today }: { month: string; day: string | null; onDay: (d: string | null) => void; today: string }) {
  const cal = useMatchCalendar(monthStart(month), monthEnd(month));
  const days: string[] = [];
  for (let d = monthStart(month); d <= monthEnd(month); d = addDays(d, 1)) days.push(d);
  const firstDow = (new Date(`${days[0]}T12:00:00Z`).getUTCDay() + 6) % 7;
  return (
    <div>
      <div className="mb-1 grid grid-cols-7 text-center text-[11px] text-faint" aria-hidden>
        {["S", "T", "Q", "Q", "S", "S", "D"].map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: firstDow }, (_, i) => (
          <span key={`e${i}`} />
        ))}
        {days.map((d) => {
          const n = cal.data?.[d] ?? 0;
          const future = d > today;
          const disabled = !n || future;
          const on = d === day;
          return (
            <button
              key={d}
              type="button"
              disabled={disabled}
              aria-pressed={on}
              aria-label={`${fmtShortNumeric(`${d}T12:00:00-03:00`)}: ${n} jogos${future ? ", ainda não disputados" : ""}`}
              onClick={() => onDay(on ? null : d)}
              className={cn(
                "num relative grid h-9 place-items-center rounded-md text-[12.5px] transition-colors",
                on ? "bg-brand font-semibold text-ground" : disabled ? "text-faint/50" : "text-ink hover:bg-raised",
              )}
            >
              {Number(d.slice(8))}
              {!disabled && !on && <span className="absolute bottom-1 size-[3px] rounded-full bg-brand" aria-hidden />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const outcomeLabel = (o: Outcome, h?: string, a?: string) => (o === "home" ? h : o === "away" ? a : "Empate");

function Row({ r }: { r: HistoricalResult }) {
  const teams = useTeamMap();
  const h = teams.get(r.homeTeamId);
  const a = teams.get(r.awayTeamId);
  return (
    <li>
      <Link href={`/partida/${r.matchId}`} className="md-row grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-4 py-3 transition-colors hover:bg-raised/60 md:grid-cols-[64px_minmax(0,1fr)_150px_110px_60px]">
        <span className="num hidden text-xs text-faint md:block">{fmtShortNumeric(r.kickoff)}</span>
        <span className="flex min-w-0 flex-col gap-1 text-[13.5px]">
          <span className="flex items-center gap-2">
            {h && <Crest crest={h.crest} size={16} />}
            <span className={cn("truncate", r.actual === "home" ? "font-semibold text-ink" : "text-ink")}>{h?.shortName}</span>
            <span className="num ml-auto font-semibold text-ink">{r.score.home}</span>
          </span>
          <span className="flex items-center gap-2">
            {a && <Crest crest={a.crest} size={16} />}
            <span className={cn("truncate", r.actual === "away" ? "font-semibold text-ink" : "text-ink")}>{a?.shortName}</span>
            <span className="num ml-auto font-semibold text-ink">{r.score.away}</span>
          </span>
          <span className="num text-[11px] text-faint md:hidden">{fmtShortNumeric(r.kickoff)}</span>
        </span>
        <span className="hidden md:block">
          <OutcomeBar outcome={r.probabilities} size="sm" />
        </span>
        <span className="hidden text-[12.5px] md:block">
          <span className="block text-faint">Previsto</span>
          <span className="block truncate text-ink">{outcomeLabel(r.predicted, h?.shortName, a?.shortName)}</span>
        </span>
        <span className="row-span-1 flex flex-col items-end">
          <span className={cn("inline-flex items-center gap-1 text-[12.5px] font-medium", r.hit ? "text-brand" : "text-subtle")}>
            {r.hit ? <Check className="size-3.5" /> : <X className="size-3.5" />}
            {r.hit ? "Acerto" : "Erro"}
          </span>
          <span className="num text-[11px] text-faint" title="Brier: 0 é perfeito, 2 é o pior">
            Brier {fmtNum(r.brier, 2)}
            {r.retroactive && <span title="Calculada depois, só com jogos anteriores ao início da partida"> · retroativa</span>}
          </span>
        </span>
      </Link>
    </li>
  );
}

export function HistoryView() {
  const today = todayISO();
  const { params, set } = useQueryParams();
  const month = params.get("mes") ? `${params.get("mes")}-01` : monthStart(today);
  const day = params.get("dia");
  const comp = params.get("liga") ?? "";
  const [query, setQuery] = useState(params.get("q") ?? "");
  const q = useDeferredValue(query);
  const [limit, setLimit] = useState(30);
  const comps = useCompetitions();

  const from = day ?? monthStart(month);
  const to = day ?? (monthEnd(month) > today ? today : monthEnd(month));
  const hist = useHistory({ from, to, competitionId: comp || undefined, query: q || undefined });
  const rows = useMemo(() => hist.data ?? [], [hist.data]);
  const n = rows.length;
  const hits = rows.filter((r) => r.hit).length;
  const brier = n ? rows.reduce((s, r) => s + r.brier, 0) / n : null;
  const favHits = rows.filter((r) => Math.max(r.probabilities.home, r.probabilities.away) >= 0.5);
  const canNext = shiftMonth(month, 1) <= monthStart(today);

  return (
    <Page>
      <PageHeader title="Histórico" description={DATA_SOURCE === "demo" ? "Projeções feitas antes de cada jogo comparadas com o resultado final." : "Projeções do modelo comparadas com o resultado final. Jogos anteriores à primeira coleta têm projeção retroativa, calculada só com jogos anteriores ao início."} />

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="flex flex-col gap-4 lg:sticky lg:top-[72px]">
          <Panel
            title={monthLabel(month)}
            aside={
              <span className="flex items-center gap-0.5">
                <button type="button" aria-label="Mês anterior" onClick={() => set({ mes: shiftMonth(month, -1).slice(0, 7), dia: null })} className="grid size-7 place-items-center rounded-md text-subtle hover:bg-raised hover:text-ink">
                  <ChevronLeft className="size-4" />
                </button>
                <button type="button" aria-label="Próximo mês" disabled={!canNext} onClick={() => set({ mes: shiftMonth(month, 1).slice(0, 7), dia: null })} className="grid size-7 place-items-center rounded-md text-subtle hover:bg-raised hover:text-ink disabled:opacity-30">
                  <ChevronRight className="size-4" />
                </button>
              </span>
            }
          >
            <MonthStrip month={month} day={day} onDay={(d) => set({ dia: d })} today={today} />
            {day && (
              <button type="button" onClick={() => set({ dia: null })} className="mt-3 text-[13px] font-medium text-brand hover:underline">
                Ver o mês inteiro
              </button>
            )}
          </Panel>
          <label className="relative flex h-9 items-center">
            <Search className="pointer-events-none absolute left-2.5 size-4 text-faint" aria-hidden />
            <span className="sr-only">Buscar clube</span>
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                set({ q: e.target.value || null });
              }}
              placeholder="Buscar clube"
              className="h-9 w-full rounded-md border border-rule bg-surface pl-8 pr-3 text-[13px] text-ink outline-none placeholder:text-faint hover:border-control focus-visible:border-brand"
            />
          </label>
          <FilterSelect label="Competição" value={comp} onChange={(v) => set({ liga: v })}>
            <option value="">Todas as competições</option>
            {comps.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </FilterSelect>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Figures
            items={[
              { label: "Jogos avaliados", value: hist.isPending ? "…" : n },
              { label: "Acertos do resultado", value: n ? fmtPct(hits / n) : "—", sub: n ? `${hits} de ${n}` : undefined },
              { label: "Brier médio", value: brier === null ? "—" : fmtNum(brier, 3), sub: "0 é perfeito; chutar 1/3 dá 0,667" },
              { label: "Com favorito ≥ 50%", value: favHits.length ? fmtPct(favHits.filter((r) => r.hit).length / favHits.length) : "—", sub: favHits.length ? `acerto em ${favHits.length} jogos` : "sem jogos" },
            ]}
          />
          <Panel title={day ? `Jogos de ${fmtShortNumeric(`${day}T12:00:00-03:00`)}` : `Jogos de ${monthLabel(month).toLowerCase()}`} aside={<span className="num">{n} jogos</span>} bodyClassName="p-0">
            {hist.isError ? (
              <ErrorState className="m-4" onRetry={() => hist.refetch()} />
            ) : hist.isPending ? (
              <Loading rows={8} className="p-4" />
            ) : n === 0 ? (
              <EmptyState className="px-4" title="Nenhum jogo encontrado" hint="Mude o mês, a competição ou a busca." />
            ) : (
              <>
                <div className="hidden grid-cols-[64px_minmax(0,1fr)_150px_110px_60px] gap-x-4 border-b border-rule px-4 py-2 text-xs text-faint md:grid">
                  <span>Data</span>
                  <span>Jogo</span>
                  <span>Probabilidades antes</span>
                  <span>Mais provável</span>
                  <span className="text-right">Acerto</span>
                </div>
                <ul className="divide-y divide-rule">
                  {rows.slice(0, limit).map((r) => (
                    <Row key={r.matchId} r={r} />
                  ))}
                </ul>
                {n > limit && (
                  <div className="border-t border-rule p-3 text-center">
                    <button type="button" onClick={() => setLimit((l) => l + 30)} className="h-8 rounded-md px-3 text-[13px] font-medium text-brand hover:bg-raised">
                      Mostrar mais {Math.min(30, n - limit)} de {n - limit}
                    </button>
                  </div>
                )}
              </>
            )}
          </Panel>
        </div>
      </div>
    </Page>
  );
}
