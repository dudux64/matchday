"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { EmptyState, ErrorState, Figures, Loading, Panel } from "@/components/md/blocks";
import { resultLetter } from "@/lib/football";
import { fmtNum, fmtShortNumeric } from "@/lib/format";
import { useHeadToHead } from "@/lib/queries";
import { cn } from "cn";
import type { MatchCtx } from "./context";

export function H2HTab({ match, home, away }: MatchCtx) {
  const q = useHeadToHead(match.homeTeamId, match.awayTeamId, 10);
  if (q.isPending) return <Loading rows={5} />;
  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  const list = (q.data ?? []).filter((m) => Date.parse(m.kickoff) < Date.parse(match.kickoff));
  if (!list.length)
    return (
      <Panel>
        <EmptyState title="Sem confrontos diretos" hint="Os dois clubes não se enfrentaram nas três últimas temporadas acompanhadas." />
      </Panel>
    );

  const chrono = [...list].reverse();
  let hw = 0, d = 0, aw = 0, goals = 0, btts = 0, o25 = 0;
  for (const m of list) {
    const r = resultLetter(m, match.homeTeamId);
    if (r === "V") hw++;
    else if (r === "E") d++;
    else aw++;
    const g = (m.score?.home ?? 0) + (m.score?.away ?? 0);
    goals += g;
    if (g > 2.5) o25++;
    if ((m.score?.home ?? 0) > 0 && (m.score?.away ?? 0) > 0) btts++;
  }
  const n = list.length;

  return (
    <div className="flex flex-col gap-5">
      <Figures
        items={[
          { label: `Vitórias ${home?.shortName}`, value: hw, sub: `${Math.round((hw / n) * 100)}% dos jogos` },
          { label: "Empates", value: d, sub: `${Math.round((d / n) * 100)}% dos jogos` },
          { label: `Vitórias ${away?.shortName}`, value: aw, sub: `${Math.round((aw / n) * 100)}% dos jogos` },
          { label: "Gols por jogo", value: fmtNum(goals / n, 1), sub: `ambos marcaram em ${btts} de ${n}` },
        ]}
      />

      <Panel title="Linha do tempo" aside={<span className="num">{n} jogos, do mais antigo ao mais recente</span>}>
        <div className="no-scrollbar -mx-1 overflow-x-auto px-1 pb-1">
          <ol className="relative flex min-w-max items-stretch gap-0">
            <span aria-hidden className="absolute inset-x-6 top-[47px] h-px bg-rule" />
            {chrono.map((m, i) => {
              const r = resultLetter(m, match.homeTeamId);
              const homeHere = m.homeTeamId === match.homeTeamId;
              return (
                <motion.li
                  key={m.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04, duration: 0.24 }}
                  className="relative flex w-[92px] flex-col items-center gap-2 text-center"
                >
                  <span className="num text-[11px] text-faint">{fmtShortNumeric(m.kickoff)}</span>
                  <Link
                    href={`/partida/${m.id}`}
                    className={cn(
                      "relative z-10 grid h-8 min-w-[54px] place-items-center rounded-md px-2 text-[13px] font-semibold ring-4 ring-surface transition-transform hover:-translate-y-px",
                      r === "V" ? "bg-brand text-ground" : r === "D" ? "bg-info text-ground" : "bg-control text-ink",
                    )}
                    aria-label={`${fmtShortNumeric(m.kickoff)}: ${m.homeTeamId === match.homeTeamId ? home?.name : away?.name} ${m.score?.home} a ${m.score?.away}`}
                  >
                    <span className="num">
                      {m.score?.home}–{m.score?.away}
                    </span>
                  </Link>
                  <span className="text-[11px] leading-4 text-subtle">
                    em casa:
                    <br />
                    <span className="font-medium text-ink">{homeHere ? home?.shortName : away?.shortName}</span>
                  </span>
                </motion.li>
              );
            })}
          </ol>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-subtle">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-brand" aria-hidden />Vitória {home?.shortName}</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-control" aria-hidden />Empate</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-info" aria-hidden />Vitória {away?.shortName}</span>
          <span>Mais de 2,5 gols em {o25} de {n}</span>
        </div>
      </Panel>
    </div>
  );
}
