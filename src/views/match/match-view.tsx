"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback } from "react";
import { EmptyState, ErrorState, Page, Panel, Skel } from "@/components/md/blocks";
import { useCompetitionMap, useMatch, useProjection, useTeamMap } from "@/lib/queries";
import { useQueryParams } from "@/lib/use-selected-date";
import { AnalysisTab } from "./analysis-tab";
import type { MatchCtx } from "./context";
import { FormTab } from "./form-tab";
import { H2HTab } from "./h2h-tab";
import { MatchHeader } from "./header";
import { OverviewTab } from "./overview-tab";
import { PlayersTab } from "./players-tab";
import { ProjectionTab } from "./projection-tab";
import { StatsTab } from "./stats-tab";
import { MatchTabs, TABS, type TabId } from "./tabs";
import { VenueTab } from "./venue-tab";

const PANELS: Record<TabId, (c: MatchCtx) => React.ReactNode> = {
  visao: (c) => <OverviewTab {...c} />,
  forma: (c) => <FormTab {...c} />,
  "casa-fora": (c) => <VenueTab {...c} />,
  estatisticas: (c) => <StatsTab {...c} />,
  confronto: (c) => <H2HTab {...c} />,
  jogadores: (c) => <PlayersTab {...c} />,
  projecoes: (c) => <ProjectionTab {...c} />,
  analise: (c) => <AnalysisTab {...c} />,
};

export function MatchView() {
  const { id } = useParams<{ id: string }>();
  const { params, set } = useQueryParams();
  const raw = params.get("aba");
  const tab: TabId = TABS.some((t) => t.id === raw) ? (raw as TabId) : "visao";
  const goTo = useCallback((t: TabId) => set({ aba: t === "visao" ? null : t }), [set]);

  const mq = useMatch(id);
  const pq = useProjection(id);
  const teams = useTeamMap();
  const comps = useCompetitionMap();

  if (mq.isError)
    return (
      <Page>
        <ErrorState onRetry={() => mq.refetch()} />
      </Page>
    );
  if (mq.isPending)
    return (
      <Page>
        <Skel className="h-[260px] rounded-lg" />
        <Skel className="mt-4 h-11" />
        <Skel className="mt-5 h-[90px] rounded-lg" />
      </Page>
    );
  if (!mq.data)
    return (
      <Page>
        <Panel>
          <EmptyState
            title="Partida não encontrada"
            hint="O endereço pode estar incompleto ou o jogo não faz parte das competições acompanhadas."
            action={
              <Link href="/jogos" className="inline-flex h-8 items-center rounded-md border border-rule px-3 text-[13px] font-medium hover:bg-raised">
                Ver jogos do dia
              </Link>
            }
          />
        </Panel>
      </Page>
    );

  const match = mq.data;
  const ctx: MatchCtx = { match, home: teams.get(match.homeTeamId), away: teams.get(match.awayTeamId), comp: comps.get(match.competitionId), projection: pq.data, goTo };

  return (
    <Page>
      <MatchHeader match={match} home={ctx.home} away={ctx.away} comp={ctx.comp} projection={pq.data} />
      <div className="mt-3">
        <MatchTabs value={tab} onChange={goTo} />
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          id={`painel-${tab}`}
          role="tabpanel"
          aria-labelledby={`aba-${tab}`}
          tabIndex={-1}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18 }}
          className="mt-5 outline-none"
        >
          {PANELS[tab](ctx)}
        </motion.div>
      </AnimatePresence>
    </Page>
  );
}
