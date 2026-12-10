import type { Match, ResultLetter } from "@/lib/contracts";

/** Result of a finished match from one team's point of view. */
export function resultLetter(m: Match, teamId: string): ResultLetter | null {
  if (!m.score || m.status !== "finished") return null;
  const own = m.homeTeamId === teamId ? m.score.home : m.score.away;
  const opp = m.homeTeamId === teamId ? m.score.away : m.score.home;
  return own > opp ? "V" : own === opp ? "E" : "D";
}

export function formOf(ms: Match[] | undefined, teamId: string): ResultLetter[] {
  return (ms ?? []).map((m) => resultLetter(m, teamId)).filter((x): x is ResultLetter => x !== null);
}

/** Accessible name for a match; never prints "undefined" while teams are still loading. */
export function matchLabel(home?: { name: string; shortName: string }, away?: { name: string; shortName: string }, long = false) {
  if (!home || !away) return "jogo";
  return long ? `${home.name} contra ${away.name}` : `${home.shortName} × ${away.shortName}`;
}
