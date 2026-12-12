"use client";

import { Check, Clock, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { EmptyState, Panel } from "@/components/md/blocks";
import { buildBingo, combinedChance, type BingoPick } from "@/lib/bingo";
import type { Match, Projection, Team } from "@/lib/contracts";
import { fmtPct, fmtTime } from "@/lib/format";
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
