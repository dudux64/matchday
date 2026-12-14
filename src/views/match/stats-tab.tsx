"use client";

import { useState } from "react";
import { Loading, Panel, Segmented } from "@/components/md/blocks";
import type { TeamStatistics } from "@/lib/contracts";
import { fmtNum, fmtPct } from "@/lib/format";
import { useTeamStats } from "@/lib/queries";
import { cn } from "cn";
import type { MatchCtx } from "./context";
import { MirrorRow, TeamsLegend } from "./shared";
import { DATA_SOURCE } from "@/lib/data";

const BANDS = ["0–15", "16–30", "31–45", "46–60", "61–75", "76–90+"];

function FreqRow({ label, home, away }: { label: string; home: number | null; away: number | null }) {
  if (home === null && away === null) return null;
  const bar = (v: number | null, cls: string) => (
    <div className="flex items-center gap-2">
      <div className="h-1.5 flex-1 rounded-full bg-raised">{v !== null && <div className={cn("h-full rounded-full", cls)} style={{ width: `${v * 100}%` }} />}</div>
      <span className="num w-10 text-right text-[13px] font-medium text-ink">{fmtPct(v)}</span>
    </div>
  );
  return (
    <tr className="border-t border-rule">
      <th scope="row" className="py-2.5 pr-3 text-left text-[13px] font-normal text-subtle">{label}</th>
      <td className="w-[34%] py-2.5 pr-3">{bar(home, "bg-home")}</td>
      <td className="w-[34%] py-2.5">{bar(away, "bg-away")}</td>
    </tr>
  );
}

function Timing({ title, s, tone }: { title: string; s: TeamStatistics; tone: "home" | "away" }) {
  if (!s.goalsByBand) return null;
  const rows = [
    { label: "Marcados", v: s.goalsByBand.scored },
    { label: "Sofridos", v: s.goalsByBand.conceded },
  ];
  const max = Math.max(1, ...s.goalsByBand.scored, ...s.goalsByBand.conceded);
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-ink">{title}</p>
      <table className="w-full border-separate border-spacing-[3px] text-[12px]">
        <thead>
          <tr>
            <th className="w-16" />
            {BANDS.map((b) => (
              <th key={b} scope="col" className="num pb-1 text-center text-[10.5px] font-normal text-faint">
                {b}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row" className="pr-1 text-left text-[11.5px] font-normal text-subtle">{r.label}</th>
              {r.v.map((n, i) => (
                <td
                  key={i}
                  className="num h-8 rounded-[4px] text-center font-medium"
                  style={{
                    background: n ? `color-mix(in oklch, var(--color-${tone}) ${Math.round(14 + (n / max) * 70)}%, transparent)` : "var(--color-raised)",
                    color: n / max > 0.55 ? "var(--color-ground)" : "var(--color-ink)",
                  }}
                  aria-label={`${r.label} entre ${BANDS[i]} minutos: ${n}`}
                >
                  {n}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function StatsTab({ match, home, away, comp }: MatchCtx) {
  const [scope, setScope] = useState<"geral" | "mando">("geral");
  const hs = useTeamStats(match.homeTeamId, { scope: scope === "geral" ? "overall" : "home", before: match.kickoff });
  const as = useTeamStats(match.awayTeamId, { scope: scope === "geral" ? "overall" : "away", before: match.kickoff });
  const ready = hs.data && as.data;
  const h = hs.data!;
  const a = as.data!;
  const noXg = comp && !comp.coverage.xg ? "sem dados nesta competição" : undefined;
  const noPoss = comp && !comp.coverage.possession ? "sem dados nesta competição" : undefined;
  const poss = (s: TeamStatistics) => (s.avgPossession === null ? null : s.avgPossession / 100);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-subtle">
          Temporada {match.season}, jogos antes desta partida.{ready && <span className="num"> Base: {h.sampleSize} e {a.sampleSize} jogos.</span>}
        </p>
        <Segmented
          label="Recorte"
          value={scope}
          onChange={setScope}
          options={[
            { value: "geral", label: "Todos os jogos" },
            { value: "mando", label: "Mandante em casa, visitante fora" },
          ]}
        />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel title="Médias por jogo" aside={DATA_SOURCE === "feed" ? "só gols: a fonte gratuita não traz outras estatísticas" : undefined}>
          <TeamsLegend home={home} away={away} className="mb-1" />
          {!ready ? (
            <Loading rows={8} />
          ) : (
            <div className="divide-y divide-rule">
              <MirrorRow label="Gols marcados" home={h.avgGoalsFor} away={a.avgGoalsFor} format={(n) => fmtNum(n, 2)} />
              <MirrorRow label="Gols sofridos" home={h.avgGoalsAgainst} away={a.avgGoalsAgainst} format={(n) => fmtNum(n, 2)} higherIsBetter={false} />
              <MirrorRow label="Finalizações" home={h.avgShots} away={a.avgShots} format={(n) => fmtNum(n, 1)} />
              <MirrorRow label="Finalizações no alvo" home={h.avgShotsOnTarget} away={a.avgShotsOnTarget} format={(n) => fmtNum(n, 1)} />
              <MirrorRow label="Escanteios a favor" home={h.avgCornersFor} away={a.avgCornersFor} format={(n) => fmtNum(n, 1)} />
              <MirrorRow label="Escanteios contra" home={h.avgCornersAgainst} away={a.avgCornersAgainst} format={(n) => fmtNum(n, 1)} higherIsBetter={false} />
              <MirrorRow label="Cartões" home={h.avgCards} away={a.avgCards} format={(n) => fmtNum(n, 1)} higherIsBetter={false} />
              <MirrorRow label="Posse de bola" home={poss(h)} away={poss(a)} format={(n) => fmtPct(n)} note={noPoss} />
              <MirrorRow label="xG criado" home={h.avgXg} away={a.avgXg} format={(n) => fmtNum(n, 2)} note={noXg} />
              <MirrorRow label="xG cedido" home={h.avgXga} away={a.avgXga} format={(n) => fmtNum(n, 2)} higherIsBetter={false} note={noXg} />
            </div>
          )}
        </Panel>

        <div className="flex flex-col gap-5">
          <Panel title="Frequência de eventos" aside="% dos jogos de cada time">
            {!ready ? (
              <Loading rows={8} />
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="text-xs">
                    <th className="pb-2 text-left font-normal text-faint" scope="col">Evento</th>
                    <th className="pb-2 text-left font-medium text-home" scope="col">{home?.shortName}</th>
                    <th className="pb-2 text-left font-medium text-away" scope="col">{away?.shortName}</th>
                  </tr>
                </thead>
                <tbody>
                  <FreqRow label="Mais de 1,5 gols" home={h.over15Pct} away={a.over15Pct} />
                  <FreqRow label="Mais de 2,5 gols" home={h.over25Pct} away={a.over25Pct} />
                  <FreqRow label="Mais de 3,5 gols" home={h.over35Pct} away={a.over35Pct} />
                  <FreqRow label="Ambos marcam" home={h.bttsPct} away={a.bttsPct} />
                  <FreqRow label="Sem sofrer gols" home={h.cleanSheetPct} away={a.cleanSheetPct} />
                  <FreqRow label="Não marcou" home={h.failedToScorePct} away={a.failedToScorePct} />
                  <FreqRow label="Mais de 9,5 escanteios" home={h.corners95Pct} away={a.corners95Pct} />
                  <FreqRow label="Mais de 4,5 cartões" home={h.cards45Pct} away={a.cards45Pct} />
                </tbody>
              </table>
            )}
          </Panel>
          {(!ready || h.goalsByBand || a.goalsByBand) && (
          <Panel title="Quando saem os gols" aside="minutos, soma da temporada">
            {!ready ? (
              <Loading rows={4} />
            ) : (
              <div className="flex flex-col gap-5">
                <Timing title={home?.shortName ?? ""} s={h} tone="home" />
                <Timing title={away?.shortName ?? ""} s={a} tone="away" />
              </div>
            )}
          </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
