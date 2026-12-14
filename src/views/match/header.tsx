"use client";

import { ChevronLeft, MapPin } from "lucide-react";
import Link from "next/link";
import { Crest } from "@/components/crest";
import { DemoTag } from "@/components/md/blocks";
import { FavoriteButton, FormStrip, LiveDot, OutcomeBar } from "@/components/md/football";
import type { Competition, Match, Projection, Team } from "@/lib/contracts";
import { formOf, matchLabel } from "@/lib/football";
import { capitalize, dateOf, fmtLongDate, fmtTime } from "@/lib/format";
import { useForm } from "@/lib/queries";
import { cn } from "cn";

function Side({ team, align, form, dim = false }: { team?: Team; align: "left" | "right"; form: ReturnType<typeof formOf>; dim?: boolean }) {
  return (
    <div className={cn("flex min-w-0 flex-1 flex-col gap-2", align === "right" ? "items-end text-right" : "items-start")}>
      {team && <Crest crest={team.crest} size={44} className="sm:size-14" title={`Escudo do ${team.name}`} />}
      <div className={cn("flex min-w-0 max-w-full items-center gap-1", align === "right" && "flex-row-reverse")}>
        <h2 className={cn("min-w-0 truncate text-[16px] font-semibold leading-6 tracking-[-0.01em] sm:text-[19px]", dim ? "text-subtle" : "text-ink")}>{team?.shortName ?? "…"}</h2>
        {team && <FavoriteButton kind="favoriteTeams" id={team.id} label={team.name} size="sm" />}
      </div>
      <FormStrip results={form} />
    </div>
  );
}

export function MatchHeader({ match, home, away, comp, projection }: { match: Match; home?: Team; away?: Team; comp?: Competition; projection?: Projection | null }) {
  const hf = useForm(match.homeTeamId, match.kickoff);
  const af = useForm(match.awayTeamId, match.kickoff);
  const day = dateOf(match.kickoff);
  const s = match.score;
  const finished = match.status === "finished" && !!s;
  const winner = finished ? (s!.home > s!.away ? "home" : s!.home < s!.away ? "away" : "draw") : null;
  const result = winner === "home" ? `Vitória do ${home?.shortName ?? "mandante"}` : winner === "away" ? `Vitória do ${away?.shortName ?? "visitante"}` : winner === "draw" ? "Empate" : null;
  return (
    <section aria-labelledby="partida-titulo" className="rounded-lg border border-rule bg-surface">
      <h1 id="partida-titulo" className="sr-only">
        {matchLabel(home, away, true)}: análise da partida
      </h1>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-4 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2 text-[13px] text-subtle">
          <Link href={`/jogos?data=${day}`} className="-ml-1.5 inline-flex items-center gap-0.5 rounded-md px-1.5 py-1 text-faint hover:bg-raised hover:text-ink" aria-label="Voltar para os jogos do dia">
            <ChevronLeft className="size-4" />
            <span className="hidden sm:inline">Jogos</span>
          </Link>
          <span className="truncate">
            {comp?.name}
            {match.round ? ` · Rodada ${match.round}` : ""}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <DemoTag />
          <FavoriteButton kind="favoriteMatches" id={match.id} label={matchLabel(home, away)} size="sm" />
        </div>
      </div>

      <div className="flex items-start gap-3 px-4 pt-5 pb-4 sm:gap-6 sm:px-8 sm:pt-6">
        <Side team={home} align="left" form={formOf(hf.data, match.homeTeamId)} dim={winner === "away"} />
        <div className="flex shrink-0 flex-col items-center gap-1 pt-2 sm:pt-3">
          {match.status === "scheduled" ? (
            <>
              <span className="num text-[26px] font-semibold leading-8 tracking-[-0.02em] text-ink sm:text-[32px]">{fmtTime(match.kickoff)}</span>
              <span className="text-xs text-faint">{capitalize(fmtLongDate(day)).split(",")[0]}</span>
            </>
          ) : (
            <>
              <span className={cn("num font-semibold tracking-[-0.03em]", finished ? "text-[40px] leading-[44px] sm:text-[56px] sm:leading-[60px]" : "text-[30px] leading-9 sm:text-[38px]")}>
                <span className={winner === "away" ? "text-subtle" : "text-ink"}>{s?.home}</span>
                <span className="px-2 text-faint">–</span>
                <span className={winner === "home" ? "text-subtle" : "text-ink"}>{s?.away}</span>
              </span>
              {match.status === "live" ? <LiveDot minute={match.minute} /> : <span className="text-xs text-faint">Encerrado</span>}
            </>
          )}
        </div>
        <Side team={away} align="right" form={formOf(af.data, match.awayTeamId)} dim={winner === "home"} />
      </div>

      <div className="flex flex-col gap-3 px-4 pb-4 sm:px-8 sm:pb-5">
        {projection && finished ? (
          <div className="mx-auto w-full max-w-[360px]">
            {result && <p className="mb-4 text-center text-[15px] font-semibold text-ink">{result}</p>}
            <p className="mb-1.5 text-center text-xs text-faint">Antes do jogo</p>
            <OutcomeBar outcome={projection.outcome} size="sm" labels={[`Vitória ${home?.shortName ?? "mandante"}`, "Empate", `Vitória ${away?.shortName ?? "visitante"}`]} />
          </div>
        ) : projection ? (
          <div>
            <div className="mb-1.5 flex justify-between text-xs text-faint">
              <span>Vitória {home?.shortName}</span>
              <span>Empate</span>
              <span>Vitória {away?.shortName}</span>
            </div>
            <OutcomeBar outcome={projection.outcome} size="lg" labels={[home?.shortName ?? "Mandante", "Empate", away?.shortName ?? "Visitante"]} />
          </div>
        ) : (
          <div className="skel h-8 rounded-md" />
        )}
        <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-faint">
          <span className="num">
            {capitalize(fmtLongDate(day))}, {fmtTime(match.kickoff)}
          </span>
          {(match.venue || home?.stadium) && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden />
              {match.venue || home?.stadium}
            </span>
          )}
        </p>
      </div>
    </section>
  );
}
