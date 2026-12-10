"use client";

import { matchLabel } from "@/lib/football";
import Link from "next/link";
import { Crest } from "@/components/crest";
import type { Match, Projection, Team } from "@/lib/contracts";
import { fmtNum, fmtTime } from "@/lib/format";
import { usePreferences } from "@/lib/preferences";
import { cn } from "cn";
import { FavoriteButton, LiveDot, OutcomeBar } from "./football";

export function MatchStatus({ match, className }: { match: Match; className?: string }) {
  if (match.status === "live") return <LiveDot minute={match.minute} />;
  if (match.status === "finished") return <span className={cn("text-[12.5px] font-medium text-faint", className)}>Encerrado</span>;
  return <span className={cn("num text-[13px] font-medium text-ink", className)}>{fmtTime(match.kickoff)}</span>;
}

function TeamLine({ team, score, winner }: { team?: Team; score: number | null; winner: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      {team ? <Crest crest={team.crest} size={18} /> : <span className="size-[18px]" />}
      <span className={cn("truncate text-[13.5px]", winner ? "font-semibold text-ink" : "text-ink")}>{team?.name ?? "…"}</span>
      {score !== null && <span className={cn("num ml-auto pl-2 text-[14px] font-semibold", winner ? "text-ink" : "text-subtle")}>{score}</span>}
    </div>
  );
}

/** A match in a list: two stacked team lines, status on the left, probabilities on the right. */
export function MatchRow({ match, home, away, projection, className }: { match: Match; home?: Team; away?: Team; projection?: Projection; className?: string }) {
  const { prefs } = usePreferences();
  const s = match.score;
  const label = matchLabel(home, away);
  return (
    <div className={cn("md-row group relative flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-raised/60 sm:gap-4", className)}>
      <div className="w-[62px] shrink-0">
        <MatchStatus match={match} />
      </div>
      <Link href={`/partida/${match.id}`} className="flex min-w-0 flex-1 flex-col gap-1 rounded-sm after:absolute after:inset-0 after:content-['']" aria-label={`Abrir análise: ${matchLabel(home, away, true)}`}>
        <TeamLine team={home} score={s ? s.home : null} winner={!!s && match.status === "finished" && s.home > s.away} />
        <TeamLine team={away} score={s ? s.away : null} winner={!!s && match.status === "finished" && s.away > s.home} />
      </Link>
      {prefs.showProbabilities && projection && (
        <div className="hidden w-[150px] shrink-0 sm:block">
          <OutcomeBar outcome={projection.outcome} size="sm" />
        </div>
      )}
      {projection && (
        <div className="num hidden w-[64px] shrink-0 text-right text-xs text-subtle md:block" title="Gols esperados pelo modelo (mandante–visitante)">
          {fmtNum(projection.expectedGoals.home, 1)}–{fmtNum(projection.expectedGoals.away, 1)}
          <div className="text-[11px] text-faint">gols esp.</div>
        </div>
      )}
      <FavoriteButton kind="favoriteMatches" id={match.id} label={label} size="sm" className="relative z-10" />
    </div>
  );
}
