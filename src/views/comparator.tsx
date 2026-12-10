"use client";

import { ArrowLeftRight } from "lucide-react";
import { useMemo } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Crest } from "@/components/crest";
import { Loading, Page, PageHeader, Panel } from "@/components/md/blocks";
import { FavoriteButton, FormStrip } from "@/components/md/football";
import type { Team, TeamStatistics } from "@/lib/contracts";
import { fmtNum, fmtPct } from "@/lib/format";
import { usePreferences } from "@/lib/preferences";
import { useCompetitions, usePointsTimeline, useStandings, useTeams, useTeamStats } from "@/lib/queries";
import { useQueryParams } from "@/lib/use-selected-date";
import { MirrorRow, usePrefersReducedMotion } from "./match/shared";
import { FilterSelect } from "./overview";

function TeamPicker({ label, value, onChange, teams, tone }: { label: string; value: string; onChange: (v: string) => void; teams: Team[]; tone: "brand" | "info" }) {
  const comps = useCompetitions();
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <span className={`flex items-center gap-1.5 text-xs font-medium ${tone === "brand" ? "text-brand" : "text-info"}`}>
        <span className={`size-2 rounded-full ${tone === "brand" ? "bg-brand" : "bg-info"}`} aria-hidden />
        {label}
      </span>
      <FilterSelect label={label} value={value} onChange={onChange}>
        {comps.data?.map((c) => (
          <optgroup key={c.id} label={c.name}>
            {teams
              .filter((t) => t.competitionId === c.id)
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
          </optgroup>
        ))}
      </FilterSelect>
    </div>
  );
}

function Identity({ team, stats, align }: { team?: Team; stats?: TeamStatistics; align: "left" | "right" }) {
  const table = useStandings(team?.competitionId);
  const comps = useCompetitions();
  const row = table.data?.find((r) => r.teamId === team?.id);
  const comp = comps.data?.find((c) => c.id === team?.competitionId);
  return (
    <div className={`flex min-w-0 flex-1 flex-col gap-2 ${align === "right" ? "items-end text-right" : ""}`}>
      {team && <Crest crest={team.crest} size={40} />}
      <div className={`flex min-w-0 max-w-full items-center gap-1 ${align === "right" ? "flex-row-reverse" : ""}`}>
        <p className="truncate text-[16px] font-semibold text-ink sm:text-[18px]"><span className="sm:hidden">{team?.shortName}</span><span className="hidden sm:inline">{team?.name}</span></p>
        {team && <FavoriteButton kind="favoriteTeams" id={team.id} label={team.name} size="sm" />}
      </div>
      <p className="text-xs text-faint">
        {comp?.shortName}
        {row && ` · ${row.position}º lugar · ${row.points} pts`}
      </p>
      {row && <FormStrip results={row.form} size="sm" />}
      {stats && (
        <p className="num text-xs text-subtle">
          {stats.wins}V {stats.draws}E {stats.losses}D · {stats.goalsFor}:{stats.goalsAgainst}
        </p>
      )}
    </div>
  );
}

export function ComparatorView() {
  const { params, set } = useQueryParams();
  const teamsQ = useTeams();
  const teams = useMemo(() => teamsQ.data ?? [], [teamsQ.data]);
  const a = params.get("a") ?? teams[0]?.id ?? "";
  const b = params.get("b") ?? teams.find((t) => t.id !== a && t.competitionId === teams.find((x) => x.id === a)?.competitionId)?.id ?? "";
  const ta = teams.find((t) => t.id === a);
  const tb = teams.find((t) => t.id === b);
  const sa = useTeamStats(a || undefined, { scope: "overall" });
  const sb = useTeamStats(b || undefined, { scope: "overall" });
  const pa = usePointsTimeline(a || undefined);
  const pb = usePointsTimeline(b || undefined);
  const reduced = usePrefersReducedMotion();
  const { prefs } = usePreferences();

  const series = useMemo(() => {
    const n = Math.max(pa.data?.length ?? 0, pb.data?.length ?? 0);
    return Array.from({ length: n }, (_, i) => ({ jogo: i + 1, a: pa.data?.[i]?.cumulative ?? null, b: pb.data?.[i]?.cumulative ?? null }));
  }, [pa.data, pb.data]);

  const sameLeague = ta && tb && ta.competitionId === tb.competitionId;
  const A = sa.data;
  const B = sb.data;
  const pct = (s: TeamStatistics | undefined, k: keyof TeamStatistics) => (s ? (s[k] as number | null) : null);

  return (
    <Page>
      <PageHeader title="Comparador" description="Dois clubes lado a lado na temporada 2026/27." />

      <div className="mt-5 flex flex-col gap-3 rounded-lg border border-rule bg-surface p-4 sm:flex-row sm:items-end">
        <TeamPicker label="Clube A" value={a} onChange={(v) => set({ a: v, b })} teams={teams} tone="brand" />
        <button
          type="button"
          onClick={() => set({ a: b, b: a })}
          aria-label="Trocar os clubes de lado"
          className="grid size-9 shrink-0 place-items-center self-center rounded-md border border-rule text-subtle transition-colors hover:bg-raised hover:text-ink sm:self-end"
        >
          <ArrowLeftRight className="size-4" />
        </button>
        <TeamPicker label="Clube B" value={b} onChange={(v) => set({ a, b: v })} teams={teams} tone="info" />
      </div>

      {!sameLeague && ta && tb && (
        <p className="mt-3 text-[13px] text-subtle">Clubes de competições diferentes: as médias refletem adversários e níveis distintos.</p>
      )}

      {a === b && a ? (
        <p className="mt-5 text-[13.5px] text-subtle">Escolha dois clubes diferentes.</p>
      ) : (
        <div className="mt-5 flex flex-col gap-5">
          <section aria-label="Clubes" className="flex items-start gap-4 rounded-lg border border-rule bg-surface p-4 sm:p-5">
            <Identity team={ta} stats={A} align="left" />
            <span className="pt-3 text-sm text-faint">×</span>
            <Identity team={tb} stats={B} align="right" />
          </section>

          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Panel title="Médias por jogo" aside={A && B && <span className="num">{A.sampleSize} e {B.sampleSize} jogos</span>}>
              {!A || !B ? (
                <Loading rows={8} />
              ) : (
                <div className="divide-y divide-rule">
                  <MirrorRow label="Aproveitamento" home={A.pointsPct} away={B.pointsPct} format={(n) => fmtPct(n)} />
                  <MirrorRow label="Gols marcados" home={A.avgGoalsFor} away={B.avgGoalsFor} format={(n) => fmtNum(n, 2)} />
                  <MirrorRow label="Gols sofridos" home={A.avgGoalsAgainst} away={B.avgGoalsAgainst} format={(n) => fmtNum(n, 2)} higherIsBetter={false} />
                  <MirrorRow label="Finalizações" home={A.avgShots} away={B.avgShots} format={(n) => fmtNum(n, 1)} />
                  <MirrorRow label="No alvo" home={A.avgShotsOnTarget} away={B.avgShotsOnTarget} format={(n) => fmtNum(n, 1)} />
                  <MirrorRow label="Escanteios" home={A.avgCornersFor} away={B.avgCornersFor} format={(n) => fmtNum(n, 1)} />
                  <MirrorRow label="Cartões" home={A.avgCards} away={B.avgCards} format={(n) => fmtNum(n, 1)} higherIsBetter={false} />
                  <MirrorRow label="Posse de bola" home={A.avgPossession === null ? null : A.avgPossession / 100} away={B.avgPossession === null ? null : B.avgPossession / 100} format={(n) => fmtPct(n)} />
                  {prefs.showXg && <MirrorRow label="xG por jogo" home={A.avgXg} away={B.avgXg} format={(n) => fmtNum(n, 2)} />}
                </div>
              )}
            </Panel>

            <div className="flex flex-col gap-5">
              <Panel title="Pontos acumulados" aside="jogo a jogo">
                {pa.isPending || pb.isPending ? (
                  <Loading rows={4} />
                ) : (
                  <div className="h-[220px]" role="img" aria-label={`Pontos acumulados: ${ta?.shortName} ${pa.data?.at(-1)?.cumulative ?? 0}, ${tb?.shortName} ${pb.data?.at(-1)?.cumulative ?? 0}`}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                        <CartesianGrid vertical={false} stroke="var(--color-rule)" />
                        <XAxis dataKey="jogo" tickLine={false} axisLine={false} tick={{ fill: "var(--color-faint)", fontSize: 11 }} />
                        <YAxis tickLine={false} axisLine={false} tick={{ fill: "var(--color-faint)", fontSize: 11 }} allowDecimals={false} />
                        <Tooltip
                          contentStyle={{ background: "var(--color-surface)", border: "1px solid var(--color-rule)", borderRadius: 6, fontSize: 12 }}
                          labelStyle={{ color: "var(--color-faint)" }}
                          labelFormatter={(l) => `Jogo ${l}`}
                          formatter={(v, name) => [`${v} pts`, name === "a" ? ta?.shortName : tb?.shortName]}
                        />
                        <Line type="monotone" dataKey="a" stroke="var(--color-brand)" strokeWidth={2} dot={false} isAnimationActive={!reduced} animationDuration={700} />
                        <Line type="monotone" dataKey="b" stroke="var(--color-info)" strokeWidth={2} dot={false} isAnimationActive={!reduced} animationDuration={700} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Panel>
              <Panel title="Frequência de eventos" bodyClassName="p-0">
                {!A || !B ? (
                  <Loading rows={6} className="p-4" />
                ) : (
                  <table className="md-table w-full text-[13px]">
                    <thead>
                      <tr className="text-xs">
                        <th scope="col" className="px-4 py-2 text-left font-normal text-faint">% dos jogos</th>
                        <th scope="col" className="px-3 py-2 text-right font-medium text-brand">{ta?.shortName}</th>
                        <th scope="col" className="px-4 py-2 text-right font-medium text-info">{tb?.shortName}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(
                        [
                          ["Mais de 2,5 gols", "over25Pct"],
                          ["Ambos marcam", "bttsPct"],
                          ["Sem sofrer gols", "cleanSheetPct"],
                          ["Não marcou", "failedToScorePct"],
                          ["Mais de 9,5 escanteios", "corners95Pct"],
                          ["Mais de 4,5 cartões", "cards45Pct"],
                        ] as [string, keyof TeamStatistics][]
                      )
                        .filter(([, k]) => pct(A, k) !== null || pct(B, k) !== null)
                        .map(([l, k]) => (
                        <tr key={k} className="border-t border-rule">
                          <th scope="row" className="px-4 py-2.5 text-left font-normal text-subtle">{l}</th>
                          <td className="num px-3 py-2.5 text-right font-medium text-ink">{fmtPct(pct(A, k))}</td>
                          <td className="num px-4 py-2.5 text-right font-medium text-ink">{fmtPct(pct(B, k))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </Panel>
            </div>
          </div>
        </div>
      )}
    </Page>
  );
}
