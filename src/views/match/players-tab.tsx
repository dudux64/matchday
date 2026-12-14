"use client";

import { Loading, Panel } from "@/components/md/blocks";
import type { Lineup, SquadEntry, Team } from "@/lib/contracts";
import { fmtNum, fmtNumericDate } from "@/lib/format";
import { useLineup, useSquad } from "@/lib/queries";
import { cn } from "cn";
import type { MatchCtx } from "./context";
import { Dash } from "./shared";

const POS: Record<string, string> = { GK: "GOL", DF: "DEF", MF: "MEI", FW: "ATA" };
const STATUS: Record<string, { label: string; cls: string }> = {
  injured: { label: "Lesionado", cls: "text-loss" },
  suspended: { label: "Suspenso", cls: "text-warn" },
  doubtful: { label: "Dúvida", cls: "text-subtle" },
};

function Leaders({ team, squad }: { team?: Team; squad: SquadEntry[] }) {
  const teamGoals = squad.reduce((s, e) => s + e.stats.goals, 0);
  const top = [...squad].sort((a, b) => b.stats.goals + b.stats.assists - (a.stats.goals + a.stats.assists) || b.stats.shots - a.stats.shots).slice(0, 6);
  const hasRating = squad.some((e) => e.stats.rating !== null);
  return (
    <Panel title={team?.shortName} bodyClassName="p-0">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-[13px]">
          <thead>
            <tr className="text-xs text-faint">
              <th scope="col" className="px-4 py-2 text-left font-normal">Jogador</th>
              <th scope="col" className="px-2 py-2 text-right font-normal" title="Jogos">J</th>
              <th scope="col" className="px-2 py-2 text-right font-normal" title="Gols">G</th>
              <th scope="col" className="px-2 py-2 text-right font-normal" title="Assistências">A</th>
              <th scope="col" className="px-2 py-2 text-right font-normal">Chutes</th>
              <th scope="col" className="px-2 py-2 text-right font-normal">No alvo</th>
              <th scope="col" className="px-2 py-2 text-right font-normal" title="Participação em gols do time: (G + A) ÷ gols do time">Part.</th>
              <th scope="col" className="px-4 py-2 text-right font-normal">Nota</th>
            </tr>
          </thead>
          <tbody>
            {top.map((e) => (
              <tr key={e.player.id} className="border-t border-rule">
                <th scope="row" className="px-4 py-2 text-left font-normal">
                  <span className="flex items-center gap-2">
                    <span className="num w-5 text-right text-xs text-faint">{e.player.number}</span>
                    <span className="truncate font-medium text-ink">{e.player.shortName}</span>
                    <span className="text-[11px] text-faint">{POS[e.player.position]}</span>
                    {e.availability.status !== "available" && <span className={cn("text-[11px] font-medium", STATUS[e.availability.status].cls)}>{STATUS[e.availability.status].label}</span>}
                  </span>
                </th>
                <td className="num px-2 py-2 text-right text-subtle">{e.stats.appearances}</td>
                <td className="num px-2 py-2 text-right font-medium text-ink">{e.stats.goals}</td>
                <td className="num px-2 py-2 text-right text-ink">{e.stats.assists}</td>
                <td className="num px-2 py-2 text-right text-subtle">{e.stats.shots}</td>
                <td className="num px-2 py-2 text-right text-subtle">{e.stats.shotsOnTarget}</td>
                <td className="num px-2 py-2 text-right text-subtle">{teamGoals ? `${Math.round(((e.stats.goals + e.stats.assists) / teamGoals) * 100)}%` : <Dash />}</td>
                <td className="num px-4 py-2 text-right text-subtle">{e.stats.rating === null ? <Dash reason={hasRating ? "Sem nota" : "Notas indisponíveis nesta competição"} /> : fmtNum(e.stats.rating, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function Absences({ team, squad }: { team?: Team; squad: SquadEntry[] }) {
  const out = squad.filter((e) => e.availability.status !== "available");
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-ink">{team?.shortName}</p>
      {!out.length ? (
        <p className="text-[13px] text-subtle">Nenhum desfalque informado.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {out.map((e) => (
            <li key={e.player.id} className="flex items-start justify-between gap-3 text-[13px]">
              <div className="min-w-0">
                <p className="truncate font-medium text-ink">
                  {e.player.shortName} <span className="text-[11px] font-normal text-faint">{POS[e.player.position]}</span>
                </p>
                <p className="text-xs text-subtle">{e.availability.reason}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className={cn("text-xs font-medium", STATUS[e.availability.status].cls)}>{STATUS[e.availability.status].label}</p>
                {e.availability.expectedReturn && <p className="num text-[11px] text-faint">volta {fmtNumericDate(`${e.availability.expectedReturn}T12:00:00-03:00`)}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const LINE_Y = [90, 68, 42, 16];

function Pitch({ team, lineup, squad, tone }: { team?: Team; lineup: Lineup; squad: SquadEntry[]; tone: "home" | "away" }) {
  const byId = new Map(squad.map((e) => [e.player.id, e.player]));
  return (
    <figure>
      <figcaption className="mb-2 flex items-baseline justify-between text-xs">
        <span className="font-medium text-ink">{team?.shortName}</span>
        <span className="num text-faint">{lineup.formation} · provável</span>
      </figcaption>
      <div className="relative aspect-[4/5] overflow-hidden rounded-md border border-rule bg-raised/60">
        <svg viewBox="0 0 100 125" className="absolute inset-0 size-full text-rule" preserveAspectRatio="none" aria-hidden>
          <rect x="3" y="3" width="94" height="119" fill="none" stroke="currentColor" strokeWidth="0.6" />
          <line x1="3" y1="3" x2="97" y2="3" stroke="currentColor" strokeWidth="0.6" />
          <rect x="25" y="104" width="50" height="18" fill="none" stroke="currentColor" strokeWidth="0.6" />
          <rect x="38" y="115" width="24" height="7" fill="none" stroke="currentColor" strokeWidth="0.6" />
          <path d="M38 3a12 12 0 0 0 24 0" fill="none" stroke="currentColor" strokeWidth="0.6" />
        </svg>
        {lineup.starters.map((s) => {
          const p = byId.get(s.playerId);
          return (
            <div key={s.playerId} className="absolute flex w-[70px] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-0.5" style={{ left: `${s.slot * 100}%`, top: `${LINE_Y[Math.min(3, s.line)]}%` }}>
              <span className={cn("num grid size-7 place-items-center rounded-full text-[11px] font-semibold text-ground", tone === "home" ? "bg-home" : "bg-away")}>{p?.number}</span>
              <span className="max-w-full truncate rounded-sm bg-surface/90 px-1 text-[10.5px] font-medium text-ink">{p?.shortName.split(" ").slice(-1)[0]}</span>
            </div>
          );
        })}
      </div>
    </figure>
  );
}

export function PlayersTab({ match, home, away, comp }: MatchCtx) {
  const day = match.kickoff.slice(0, 10);
  const hs = useSquad(match.homeTeamId, day);
  const as = useSquad(match.awayTeamId, day);
  const hl = useLineup(match.id, match.homeTeamId);
  const al = useLineup(match.id, match.awayTeamId);
  if (hs.isPending || as.isPending) return <Loading rows={8} />;

  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="destaques">
        <h2 id="destaques" className="mb-2 text-[14px] font-semibold text-ink">Destaques da temporada</h2>
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <Leaders team={home} squad={hs.data ?? []} />
          <Leaders team={away} squad={as.data ?? []} />
        </div>
      </section>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Panel title="Desfalques e dúvidas" aside={<span>para o dia do jogo</span>}>
          <div className="flex flex-col gap-5">
            <Absences team={home} squad={hs.data ?? []} />
            <Absences team={away} squad={as.data ?? []} />
          </div>
        </Panel>
        <Panel title="Escalações prováveis" aside={<span>não confirmadas</span>}>
          {hl.isPending || al.isPending ? (
            <Loading rows={4} />
          ) : !hl.data || !al.data ? (
            <p className="text-[13.5px] text-subtle">
              {comp?.name} não fornece escalações prováveis. Esta seção fica vazia em vez de mostrar uma escalação inventada.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Pitch team={home} lineup={hl.data} squad={hs.data ?? []} tone="home" />
              <Pitch team={away} lineup={al.data} squad={as.data ?? []} tone="away" />
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
