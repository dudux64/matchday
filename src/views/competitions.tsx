"use client";

import { Star } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Crest } from "@/components/crest";
import { ErrorState, Loading, Page, PageHeader, Panel } from "@/components/md/blocks";
import { FormStrip } from "@/components/md/football";
import { DATA_SOURCE } from "@/lib/data";
import { fmtPct, fmtSigned } from "@/lib/format";
import { usePreferences } from "@/lib/preferences";
import { useCompetitions, useStandings, useTeamMap } from "@/lib/queries";
import { useQueryParams } from "@/lib/use-selected-date";
import { cn } from "cn";

const COVERAGE: { key: "xg" | "possession" | "lineups" | "playerRatings"; label: string }[] = [
  { key: "xg", label: "xG" },
  { key: "possession", label: "Posse de bola" },
  { key: "lineups", label: "Escalações prováveis" },
  { key: "playerRatings", label: "Notas de jogadores" },
];

export function CompetitionsView() {
  const { params, set } = useQueryParams();
  const comps = useCompetitions();
  const id = params.get("liga") ?? comps.data?.[0]?.id;
  const comp = comps.data?.find((c) => c.id === id);
  const table = useStandings(id);
  const teams = useTeamMap();
  const { prefs, toggle, hydrated } = usePreferences();
  const fav = hydrated && !!id && prefs.favoriteCompetitions.includes(id);

  return (
    <Page>
      <PageHeader title="Competições" description="Classificação da temporada 2026/27 e cobertura de dados de cada liga." />

      <div role="tablist" aria-label="Competição" className="no-scrollbar mt-5 flex gap-2 overflow-x-auto">
        {comps.data?.map((c) => {
          const on = c.id === id;
          return (
            <button
              key={c.id}
              role="tab"
              type="button"
              aria-selected={on}
              onClick={() => set({ liga: c.id })}
              className={cn(
                "flex shrink-0 flex-col items-start rounded-md border px-3.5 py-2 text-left transition-colors",
                on ? "border-control bg-active" : "border-rule bg-surface hover:border-control",
              )}
            >
              <span className="text-[13.5px] font-medium text-ink">{c.name}</span>
              <span className="text-xs text-faint">{c.country}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <Panel
          title={comp ? `Classificação · ${comp.name}` : "Classificação"}
          aside={
            comp && (
              <button
                type="button"
                aria-pressed={fav}
                onClick={() => {
                  const on = toggle("favoriteCompetitions", comp.id);
                  toast(on ? `${comp.name} nas competições favoritas` : `${comp.name} removida das favoritas`);
                }}
                className={cn("inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium hover:bg-raised", fav ? "text-warn" : "text-subtle")}
              >
                <Star className="size-3.5" fill={fav ? "currentColor" : "none"} />
                {fav ? "Favorita" : "Favoritar"}
              </button>
            )
          }
          bodyClassName="p-0"
        >
          {table.isError ? (
            <ErrorState className="m-4" onRetry={() => table.refetch()} />
          ) : table.isPending || !table.data ? (
            <Loading rows={10} className="p-4" />
          ) : (
            <div className="overflow-x-auto">
              <table className="md-table w-full text-[13px]">
                <thead>
                  <tr className="text-xs text-faint">
                    <th scope="col" className="w-10 py-2 pl-4 text-right font-normal">#</th>
                    <th scope="col" className="px-3 py-2 text-left font-normal">Clube</th>
                    <th scope="col" className="px-2 py-2 text-right font-normal" title="Jogos">J</th>
                    <th scope="col" className="hidden px-2 py-2 text-right font-normal sm:table-cell" title="Vitórias">V</th>
                    <th scope="col" className="hidden px-2 py-2 text-right font-normal sm:table-cell" title="Empates">E</th>
                    <th scope="col" className="hidden px-2 py-2 text-right font-normal sm:table-cell" title="Derrotas">D</th>
                    <th scope="col" className="hidden px-2 py-2 text-right font-normal md:table-cell" title="Gols pró e contra">Gols</th>
                    <th scope="col" className="px-2 py-2 text-right font-normal" title="Saldo de gols">SG</th>
                    <th scope="col" className="px-2 py-2 text-right font-semibold text-subtle">Pts</th>
                    <th scope="col" className="hidden px-2 py-2 text-right font-normal lg:table-cell">Aprov.</th>
                    <th scope="col" className="hidden py-2 pr-4 pl-3 text-left font-normal md:table-cell">Últimos 5</th>
                  </tr>
                </thead>
                <tbody>
                  {table.data.map((r) => {
                    const t = teams.get(r.teamId);
                    const sg = r.goalsFor - r.goalsAgainst;
                    const favTeam = hydrated && prefs.favoriteTeams.includes(r.teamId);
                    return (
                      <tr key={r.teamId} className={cn("border-t border-rule", favTeam && "bg-brand-soft/40")}>
                        <td className="num py-2.5 pl-4 text-right text-subtle">{r.position}</td>
                        <td className="px-3 py-2.5">
                          <Link href={`/comparador?a=${r.teamId}`} className="flex items-center gap-2.5 font-medium text-ink hover:underline">
                            {t && <Crest crest={t.crest} size={18} />}
                            <span className="truncate">{t?.name}</span>
                          </Link>
                        </td>
                        <td className="num px-2 py-2.5 text-right text-subtle">{r.played}</td>
                        <td className="num hidden px-2 py-2.5 text-right text-subtle sm:table-cell">{r.wins}</td>
                        <td className="num hidden px-2 py-2.5 text-right text-subtle sm:table-cell">{r.draws}</td>
                        <td className="num hidden px-2 py-2.5 text-right text-subtle sm:table-cell">{r.losses}</td>
                        <td className="num hidden px-2 py-2.5 text-right text-subtle md:table-cell">
                          {r.goalsFor}:{r.goalsAgainst}
                        </td>
                        <td className="num px-2 py-2.5 text-right text-subtle">{fmtSigned(sg)}</td>
                        <td className="num px-2 py-2.5 text-right font-semibold text-ink">{r.points}</td>
                        <td className="num hidden px-2 py-2.5 text-right text-subtle lg:table-cell">{fmtPct(r.played ? r.points / (r.played * 3) : null)}</td>
                        <td className="hidden py-2.5 pr-4 pl-3 md:table-cell">
                          <FormStrip results={r.form} size="sm" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <div className="flex flex-col gap-5">
          {DATA_SOURCE === "demo" && (
          <Panel title="Cobertura de dados">
            {comp ? (
              <ul className="flex flex-col gap-2 text-[13px]">
                {COVERAGE.map((c) => (
                  <li key={c.key} className="flex items-center justify-between">
                    <span className="text-subtle">{c.label}</span>
                    <span className={cn("font-medium", comp.coverage[c.key] ? "text-ink" : "text-faint")}>{comp.coverage[c.key] ? "Disponível" : "Indisponível"}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Loading rows={4} />
            )}
            <p className="mt-3 text-[11.5px] leading-5 text-faint">Quando um dado não existe na fonte, o Matchday mostra um traço em vez de zero.</p>
          </Panel>
          )}
          <Panel title="Formato">
            {comp && (
              <dl className="grid grid-cols-[1fr_auto] gap-y-2 text-[13px]">
                <dt className="text-subtle">Clubes</dt>
                <dd className="num text-ink">{comp.teamsCount}</dd>
                <dt className="text-subtle">Rodadas</dt>
                <dd className="num text-ink">{comp.roundsCount}</dd>
                <dt className="text-subtle">Temporada</dt>
                <dd className="num text-ink">{comp.season}</dd>
              </dl>
            )}
          </Panel>
        </div>
      </div>
    </Page>
  );
}
