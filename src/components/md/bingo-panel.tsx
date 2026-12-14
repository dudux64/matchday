"use client";

import { Check, Clock, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { EmptyState, Loading, Panel } from "@/components/md/blocks";
import { bingoTally, buildBingo, combinedChance, type BingoDay, type BingoPick } from "@/lib/bingo";
import { addDays } from "@/lib/data";
import { useMatchesByDates, useProjections } from "@/lib/queries";
import type { Match, Projection, Team } from "@/lib/contracts";
import { capitalize, fmtPct, fmtShortDate, fmtTime } from "@/lib/format";
import { cn } from "cn";

const RESULT = {
  acertou: { icon: Check, text: "Acertou", className: "text-win" },
  errou: { icon: X, text: "Errou", className: "text-loss" },
  pendente: { icon: Clock, text: "A jogar", className: "text-faint" },
} as const;

function PickRow({ pick, on, onToggle, teams }: { pick: BingoPick; on: boolean; onToggle: () => void; teams: Map<string, Team> }) {
  const h = teams.get(pick.match.homeTeamId);
  const a = teams.get(pick.match.awayTeamId);
  const r = RESULT[pick.result];
  return (
    <li className={cn("flex items-center gap-3 px-4 py-2.5", !on && "opacity-45")}>
      <input
        type="checkbox"
        checked={on}
        onChange={onToggle}
        aria-label={`Incluir ${pick.label} em ${h?.shortName} × ${a?.shortName}`}
        className="size-4 shrink-0 accent-[var(--color-brand)]"
      />
      <Link href={`/partida/${pick.match.id}`} className="min-w-0 flex-1" data-bingo-pick>
        <p className="truncate text-[13.5px] font-medium text-ink">{pick.label}</p>
        <p className="num truncate text-xs text-faint">
          {fmtTime(pick.match.kickoff)} · {h?.shortName} × {a?.shortName}
        </p>
      </Link>
      <div className="w-[64px] shrink-0 text-right">
        <p className="num text-[14px] font-semibold text-ink">{fmtPct(pick.probability)}</p>
        <p className={cn("inline-flex items-center gap-0.5 text-[11px]", r.className)}>
          <r.icon className="size-3" aria-hidden />
          {r.text}
        </p>
      </div>
    </li>
  );
}

/** The model's most likely selection of each match of the day, and the chance of all of them coming true. */
export function BingoPanel({ matches, proj, teams }: { matches: Match[]; proj: Record<string, Projection>; teams: Map<string, Team> }) {
  const picks = useMemo(() => buildBingo(matches, proj, teams), [matches, proj, teams]);
  const [off, setOff] = useState<Set<string>>(new Set());
  const chosen = picks.filter((p) => !off.has(p.match.id));
  const chance = combinedChance(chosen);
  const done = chosen.filter((p) => p.result !== "pendente");
  const hits = done.filter((p) => p.result === "acertou").length;

  const toggle = (id: string) =>
    setOff((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <Panel title="Bingo do dia" aside="Estimado · segundo o modelo" bodyClassName="p-0" id="bingo-do-dia">
      {picks.length < 2 ? (
        <EmptyState className="px-4" title="Sem cartela neste dia" hint="O bingo precisa de pelo menos duas escolhas que o modelo considere com 50% de chance ou mais." />
      ) : (
        <>
          <p className="px-4 pt-3 text-xs leading-5 text-faint">
            As escolhas mais fortes do modelo em vitória, gols e ambos marcam, uma por jogo. Marque ou desmarque para ver como a chance de acertar tudo muda.
          </p>
          <ul className="mt-1 divide-y divide-rule">
            {picks.map((p) => (
              <PickRow key={p.match.id} pick={p} on={!off.has(p.match.id)} onToggle={() => toggle(p.match.id)} teams={teams} />
            ))}
          </ul>
          <div className="border-t border-rule bg-raised/40 px-4 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-[13px] text-ink">
                Chance de acertar {chosen.length === 1 ? "a escolha" : `as ${chosen.length}`}
              </p>
              <p className="display num text-[24px] text-ink" data-bingo-chance>
                {chosen.length ? fmtPct(chance) : "—"}
              </p>
            </div>
            <p className="mt-1 text-[11.5px] leading-4 text-faint">
              {done.length
                ? `${hits} de ${done.length} já ${done.length === 1 ? "decidida" : "decididas"} deram certo.`
                : "Multiplica as chances de cada jogo, que são independentes. Cada escolha a mais derruba a chance do conjunto."}
            </p>
          </div>
        </>
      )}
    </Panel>
  );
}

const REVIEW_DAYS = 7;

function ReviewRow({ pick, teams, retroactive }: { pick: BingoPick; teams: Map<string, Team>; retroactive: boolean }) {
  const h = teams.get(pick.match.homeTeamId);
  const a = teams.get(pick.match.awayTeamId);
  const r = RESULT[pick.result];
  const s = pick.match.score;
  return (
    <li>
      <Link href={`/partida/${pick.match.id}`} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-raised/60" data-bingo-review-pick>
        <r.icon className={cn("size-4 shrink-0", r.className)} aria-label={r.text} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-medium text-ink">
            {pick.label} <span className="num font-normal text-faint">· {fmtPct(pick.probability)}{retroactive ? " · retroativa" : ""}</span>
          </p>
          <p className="num truncate text-xs text-faint">
            {h?.shortName} {s ? `${s.home} × ${s.away}` : "×"} {a?.shortName}
          </p>
        </div>
        <span className={cn("shrink-0 text-xs font-medium", r.className)}>{r.text}</span>
      </Link>
    </li>
  );
}

/** Yesterday's bingo against the final scores, plus the hit rate of the last seven days. */
export function BingoReviewPanel({ date, teams }: { date: string; teams: Map<string, Team> }) {
  const dates = useMemo(() => Array.from({ length: REVIEW_DAYS }, (_, i) => addDays(date, -(i + 1))), [date]);
  const dayQs = useMatchesByDates(dates);
  const pending = dayQs.some((q) => q.isPending);
  const byDay = dayQs.map((q) => q.data ?? []);
  const ids = byDay.flat().map((m) => m.id);
  const projQ = useProjections(ids);
  const proj = useMemo(() => projQ.data ?? {}, [projQ.data]);

  const days: BingoDay[] = pending ? [] : dates.map((d, i) => ({ date: d, picks: buildBingo(byDay[i], proj, teams) }));
  const yesterday = days[0];
  const dayTally = yesterday ? bingoTally([yesterday]) : null;
  const week = bingoTally(days);
  const anyRetro = days.some((d) => d.picks.some((p) => proj[p.match.id]?.retroactive));

  return (
    <Panel title="Como foi o bingo de ontem" aside={capitalize(fmtShortDate(dates[0]))} bodyClassName="p-0" id="bingo-de-ontem">
      {pending || projQ.isPending ? (
        <Loading rows={4} className="p-4" />
      ) : (
        <>
          {!yesterday || yesterday.picks.length < 2 ? (
            <EmptyState className="px-4" title="Sem bingo nesse dia" hint="Não havia escolhas suficientes do modelo para montar a cartela." />
          ) : (
            <>
              <ul className="divide-y divide-rule">
                {yesterday.picks.map((p) => (
                  <ReviewRow key={p.match.id} pick={p} teams={teams} retroactive={!!proj[p.match.id]?.retroactive} />
                ))}
              </ul>
              {dayTally && (
                <p className="border-t border-rule px-4 py-3 text-[13px] text-ink" data-bingo-day-result>
                  {dayTally.decided === 0
                    ? "Nenhum jogo da cartela terminou ainda."
                    : `${dayTally.hits} de ${dayTally.decided} escolhas certas${dayTally.cards ? (dayTally.fullCards ? " · cartela completa" : " · cartela não fechou") : ""}.`}
                </p>
              )}
            </>
          )}
          <div className="border-t border-rule bg-raised/40 px-4 py-3">
            <p className="text-xs text-faint">Últimos {REVIEW_DAYS} dias</p>
            {week.decided === 0 ? (
              <p className="mt-1 text-[13px] text-ink">Ainda sem escolhas decididas nesse período.</p>
            ) : (
              <>
                <div className="mt-1 flex items-baseline justify-between gap-3">
                  <p className="text-[13px] text-ink">
                    {week.hits} de {week.decided} escolhas certas
                  </p>
                  <p className="display num text-[24px] text-ink" data-bingo-week-rate>
                    {fmtPct(week.rate)}
                  </p>
                </div>
                <p className="mt-1 text-[11.5px] leading-4 text-faint">
                  O modelo esperava em média {fmtPct(week.expected)}. Cartelas completas: {week.fullCards} de {week.cards}.
                  {anyRetro ? " Inclui projeções retroativas, feitas depois só com jogos anteriores." : ""}
                </p>
              </>
            )}
          </div>
        </>
      )}
    </Panel>
  );
}
