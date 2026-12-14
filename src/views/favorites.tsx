"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { toast } from "sonner";
import { Crest } from "@/components/crest";
import { EmptyState, Loading, Page, PageHeader, Panel } from "@/components/md/blocks";
import { FormStrip } from "@/components/md/football";
import { MatchRow } from "@/components/md/match-row";
import type { Match, Team } from "@/lib/contracts";
import { formOf } from "@/lib/football";
import { dateOf, fmtShortDate, fmtTime } from "@/lib/format";
import { usePreferences } from "@/lib/preferences";
import { useCompetitionMap, useForm, useMatches, useProjections, useTeamMap, useTeamMatches, useTeams } from "@/lib/queries";
import { FilterSelect } from "./overview";

function TeamCard({ team, onRemove }: { team: Team; onRemove: () => void }) {
  const comps = useCompetitionMap();
  const teams = useTeamMap();
  const next = useTeamMatches(team.id, { status: "scheduled", limit: 1 });
  const form = useForm(team.id, undefined);
  const n = next.data?.[0];
  const opp = n ? teams.get(n.homeTeamId === team.id ? n.awayTeamId : n.homeTeamId) : undefined;
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-rule bg-surface p-4">
      <div className="flex items-start gap-3">
        <Crest crest={team.crest} size={32} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14.5px] font-semibold text-ink">{team.shortName}</p>
          <p className="text-xs text-faint">{comps.get(team.competitionId)?.name}</p>
        </div>
        <button type="button" onClick={onRemove} aria-label={`Remover ${team.name} dos favoritos`} className="grid size-7 place-items-center rounded-md text-faint hover:bg-raised hover:text-ink">
          <X className="size-4" />
        </button>
      </div>
      <div className="flex items-center justify-between text-xs">
        <span className="text-faint">Últimos jogos</span>
        {form.data ? <FormStrip results={formOf(form.data, team.id)} size="sm" /> : <span className="skel h-4 w-24 rounded" />}
      </div>
      <div className="border-t border-rule pt-3 text-[13px]">
        <p className="text-xs text-faint">Próximo jogo</p>
        {next.isPending ? (
          <span className="skel mt-1 block h-5 w-40 rounded" />
        ) : n ? (
          <Link href={`/partida/${n.id}`} className="mt-0.5 flex items-center justify-between gap-2 font-medium text-ink hover:underline">
            <span className="truncate">
              {n.homeTeamId === team.id ? "em casa contra" : "fora contra"} {opp?.shortName}
            </span>
            <span className="num shrink-0 text-xs font-normal text-subtle">
              {fmtShortDate(dateOf(n.kickoff)).split(", ")[1]}, {fmtTime(n.kickoff)}
            </span>
          </Link>
        ) : (
          <p className="mt-0.5 text-subtle">Sem jogos marcados.</p>
        )}
      </div>
    </li>
  );
}

export function FavoritesView() {
  const { prefs, toggle, hydrated } = usePreferences();
  const allTeams = useTeams();
  const teams = useTeamMap();
  const matchQs = useMatches(hydrated ? prefs.favoriteMatches : []);
  const matches = useMemo(() => matchQs.map((q) => q.data).filter((m): m is Match => !!m), [matchQs]);
  const proj = useProjections(matches.map((m) => m.id)).data ?? {};
  const upcoming = matches.filter((m) => m.status !== "finished").sort((a, b) => a.kickoff.localeCompare(b.kickoff));
  const past = matches.filter((m) => m.status === "finished").sort((a, b) => b.kickoff.localeCompare(a.kickoff));
  const favTeams = hydrated ? prefs.favoriteTeams.map((id) => teams.get(id)).filter((t): t is Team => !!t) : [];

  const removeTeam = (t: Team) => {
    toggle("favoriteTeams", t.id);
    toast(`${t.name} removido dos favoritos`, { action: { label: "Desfazer", onClick: () => toggle("favoriteTeams", t.id) } });
  };

  return (
    <Page>
      <PageHeader title="Favoritos" description="Clubes e jogos marcados com a estrela. Ficam salvos neste navegador." />

      <section aria-labelledby="clubes-fav" className="mt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="clubes-fav" className="text-[15px] font-semibold text-ink">
            Clubes <span className="num font-normal text-faint">{favTeams.length || ""}</span>
          </h2>
          <FilterSelect
            label="Adicionar clube"
            value=""
            onChange={(v) => {
              if (!v) return;
              toggle("favoriteTeams", v);
              toast(`${teams.get(v)?.shortName} adicionado aos favoritos`);
            }}
            className="w-[220px]"
          >
            <option value="">Adicionar clube…</option>
            {allTeams.data
              ?.filter((t) => !prefs.favoriteTeams.includes(t.id))
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.shortName}
                </option>
              ))}
          </FilterSelect>
        </div>
        {!hydrated ? (
          <Loading rows={2} />
        ) : favTeams.length === 0 ? (
          <Panel>
            <EmptyState title="Nenhum clube favorito" hint="Use “Adicionar clube” ou a estrela ao lado do nome de um clube na página da partida ou no comparador." />
          </Panel>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {favTeams.map((t) => (
              <TeamCard key={t.id} team={t} onRemove={() => removeTeam(t)} />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="jogos-fav" className="mt-8 flex flex-col gap-4">
        <h2 id="jogos-fav" className="text-[15px] font-semibold text-ink">
          Jogos <span className="num font-normal text-faint">{matches.length || ""}</span>
        </h2>
        {!hydrated || matchQs.some((q) => q.isPending) ? (
          <Loading rows={3} />
        ) : matches.length === 0 ? (
          <Panel>
            <EmptyState
              title="Nenhum jogo favorito"
              hint="Marque a estrela em um jogo na lista de jogos do dia para acompanhá-lo aqui."
              action={
                <Link href="/jogos" className="inline-flex h-8 items-center rounded-md border border-rule px-3 text-[13px] font-medium hover:bg-raised">
                  Ver jogos do dia
                </Link>
              }
            />
          </Panel>
        ) : (
          <>
            {[
              { title: "Próximos e ao vivo", list: upcoming },
              { title: "Encerrados", list: past },
            ]
              .filter((g) => g.list.length)
              .map((g) => (
                <Panel key={g.title} title={g.title} bodyClassName="p-0">
                  <ul className="divide-y divide-rule">
                    {g.list.map((m) => (
                      <li key={m.id}>
                        <div className="px-4 pt-2.5 text-[11px] text-faint">{fmtShortDate(dateOf(m.kickoff))}</div>
                        <MatchRow match={m} home={teams.get(m.homeTeamId)} away={teams.get(m.awayTeamId)} projection={proj[m.id]} />
                      </li>
                    ))}
                  </ul>
                </Panel>
              ))}
          </>
        )}
      </section>
    </Page>
  );
}
