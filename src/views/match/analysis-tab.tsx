"use client";

import { useNow } from "@/lib/client-state";
import { EmptyState, ErrorState, Loading, Panel } from "@/components/md/blocks";
import { fmtNumericDate, fmtTime } from "@/lib/format";
import { useAnalysis, useSources } from "@/lib/queries";
import type { MatchCtx } from "./context";

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {items.map((t) => (
        <li key={t} className="relative pl-4 text-[13.5px] leading-6 text-subtle before:absolute before:top-[11px] before:left-0 before:size-1 before:rounded-full before:bg-faint">
          {t}
        </li>
      ))}
    </ul>
  );
}

export function AnalysisTab({ match, home, away, goTo }: MatchCtx) {
  const q = useAnalysis(match.id);
  const sources = useSources();
  const now = useNow();
  if (q.isPending) return <Loading rows={8} />;
  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  const a = q.data;
  if (!a) return <EmptyState title="Análise indisponível para este jogo" />;
  if (Date.parse(a.generatedAt) > now)
    return (
      <Panel>
        <EmptyState
          title="Análise ainda não publicada"
          hint={`Será publicada em ${fmtNumericDate(a.generatedAt)}, às ${fmtTime(a.generatedAt)}. Até lá, veja as projeções do modelo.`}
          action={
            <button type="button" onClick={() => goTo("projecoes")} className="h-8 rounded-md border border-rule px-3 text-[13px] font-medium hover:bg-raised">
              Ver projeções
            </button>
          }
        />
      </Panel>
    );

  const used = (sources.data ?? []).filter((s) => a.sourceIds.includes(s.id));

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <article className="flex flex-col gap-5">
        <Panel>
          <p className="text-xs text-faint">
            {a.isDemo ? "Análise de demonstração" : a.generator} · publicada em {fmtNumericDate(a.generatedAt)} às {fmtTime(a.generatedAt)}
          </p>
          <h2 className="mt-2 text-[19px] font-semibold leading-7 tracking-[-0.01em] text-ink">{a.headline}</h2>
          <p className="mt-2 max-w-[70ch] text-[14.5px] leading-7 text-subtle">{a.summary}</p>
        </Panel>
        <Panel title="Contexto">
          <Bullets items={a.context} />
        </Panel>
        <div className="grid gap-5 md:grid-cols-2">
          {[
            { team: home, s: a.strengths.home, w: a.weaknesses.home, dot: "bg-home" },
            { team: away, s: a.strengths.away, w: a.weaknesses.away, dot: "bg-away" },
          ].map(({ team, s, w, dot }) => (
            <Panel
              key={team?.id}
              title={
                <span className="flex items-center gap-2">
                  <span className={`size-2 rounded-full ${dot}`} aria-hidden />
                  {team?.shortName}
                </span>
              }
            >
              <p className="mb-1.5 text-xs font-medium text-ink">Pontos fortes</p>
              <Bullets items={s} />
              <p className="mt-4 mb-1.5 text-xs font-medium text-ink">Pontos fracos</p>
              <Bullets items={w} />
            </Panel>
          ))}
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <Panel title="Tendências">
            <Bullets items={a.trends} />
          </Panel>
          <Panel title="O que pode mudar o jogo">
            <Bullets items={a.swingFactors} />
          </Panel>
        </div>
        <Panel title="Conclusão">
          <p className="max-w-[70ch] text-[14.5px] leading-7 text-ink">{a.conclusion}</p>
          <p className="mt-3 text-xs text-faint">A conclusão descreve probabilidades, não certezas.</p>
        </Panel>
      </article>
      <aside className="flex flex-col gap-5 lg:sticky lg:top-[120px]">
        <Panel title="Fontes e data">
          <dl className="mb-3 flex flex-col gap-1 text-[13px]">
            <div className="flex justify-between gap-3">
              <dt className="text-faint">Gerada por</dt>
              <dd className="text-right text-ink">{a.generator}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-faint">Publicada</dt>
              <dd className="num text-right text-ink">
                {fmtNumericDate(a.generatedAt)}, {fmtTime(a.generatedAt)}
              </dd>
            </div>
          </dl>
          <ul className="flex flex-col gap-3 border-t border-rule pt-3">
            {used.map((s) => (
              <li key={s.id} className="text-[13px]">
                <p className="font-medium text-ink">{s.name}</p>
                <p className="text-xs leading-5 text-subtle">{s.description}</p>
              </li>
            ))}
          </ul>
        </Panel>
        <p className="px-1 text-xs leading-5 text-faint">
          Texto escrito por regras a partir das estatísticas desta página. Na versão final, um modelo de linguagem redige a análise com as mesmas fontes.
        </p>
      </aside>
    </div>
  );
}
