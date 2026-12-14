"use client";

/** TanStack Query hooks: the only way components read data. Keys are stable and serialisable. */
import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import type { Competition, Team } from "@/lib/contracts";
import { repository, type HistoryQuery, type TeamStatsQuery } from "@/lib/data";

const r = repository;

export const useMeta = () => useQuery({ queryKey: ["meta"], queryFn: () => r.getMeta(), staleTime: 60_000 });
export const useSources = () => useQuery({ queryKey: ["sources"], queryFn: () => r.getDataSources(), staleTime: Infinity });
export const useCompetitions = () => useQuery({ queryKey: ["competitions"], queryFn: () => r.getCompetitions(), staleTime: Infinity });
export const useTeams = (competitionId?: string) =>
  useQuery({ queryKey: ["teams", competitionId ?? "all"], queryFn: () => r.getTeams(competitionId), staleTime: Infinity });

export const useMatchesByDate = (date: string | null) =>
  useQuery({ queryKey: ["matches", "date", date], queryFn: () => r.getMatchesByDate(date!), enabled: !!date, placeholderData: keepPreviousData, refetchInterval: 60_000 });

export const useMatchCalendar = (from: string, to: string) =>
  useQuery({ queryKey: ["calendar", from, to], queryFn: () => r.getMatchCalendar(from, to), staleTime: Infinity });

export const useMatch = (id: string, enabled = true) => useQuery({ queryKey: ["match", id], queryFn: () => r.getMatch(id), refetchInterval: 60_000, enabled });

export const useTeamMatches = (teamId: string | undefined, opts: { before?: string; limit?: number; status?: "finished" | "scheduled" } = {}) =>
  useQuery({ queryKey: ["team-matches", teamId, opts], queryFn: () => r.getTeamMatches(teamId!, opts), enabled: !!teamId });

export const useHeadToHead = (a: string | undefined, b: string | undefined, limit = 10) =>
  useQuery({ queryKey: ["h2h", a, b, limit], queryFn: () => r.getHeadToHead(a!, b!, limit), enabled: !!a && !!b });

export const useTeamStats = (teamId: string | undefined, q: TeamStatsQuery) =>
  useQuery({ queryKey: ["team-stats", teamId, q], queryFn: () => r.getTeamStatistics(teamId!, q), enabled: !!teamId, placeholderData: keepPreviousData });

export const usePointsTimeline = (teamId: string | undefined) =>
  useQuery({ queryKey: ["points", teamId], queryFn: () => r.getPointsTimeline(teamId!), enabled: !!teamId });

export const useStandings = (competitionId: string | undefined) =>
  useQuery({ queryKey: ["standings", competitionId], queryFn: () => r.getStandings(competitionId!), enabled: !!competitionId, placeholderData: keepPreviousData });

export const useSquad = (teamId: string | undefined, asOf?: string) =>
  useQuery({ queryKey: ["squad", teamId, asOf], queryFn: () => r.getSquad(teamId!, asOf), enabled: !!teamId });

export const useLineup = (matchId: string, teamId: string | undefined) =>
  useQuery({ queryKey: ["lineup", matchId, teamId], queryFn: () => r.getProbableLineup(matchId, teamId!), enabled: !!teamId });

export const useProjection = (matchId: string) => useQuery({ queryKey: ["projection", matchId], queryFn: () => r.getProjection(matchId), staleTime: Infinity });

export const useProjections = (ids: string[]) =>
  useQuery({ queryKey: ["projections", ids], queryFn: () => r.getProjections(ids), enabled: ids.length > 0, staleTime: Infinity, placeholderData: keepPreviousData });

export const useAnalysis = (matchId: string) => useQuery({ queryKey: ["analysis", matchId], queryFn: () => r.getMatchAnalysis(matchId), staleTime: Infinity });

export const useHistory = (q: HistoryQuery) => useQuery({ queryKey: ["history", q], queryFn: () => r.getHistory(q), placeholderData: keepPreviousData });

export const useSearch = (query: string) =>
  useQuery({ queryKey: ["search", query], queryFn: () => r.search(query), enabled: query.trim().length > 0, placeholderData: keepPreviousData });

/** id → team / competition lookups for components that only hold ids. */

export function useTeamMap() {
  const q = useTeams();
  return useMemo(() => new Map<string, Team>((q.data ?? []).map((t) => [t.id, t])), [q.data]);
}

export function useCompetitionMap() {
  const q = useCompetitions();
  return useMemo(() => new Map<string, Competition>((q.data ?? []).map((c) => [c.id, c])), [q.data]);
}

export function useAnalyses(ids: string[]) {
  return useQueries({
    queries: ids.map((id) => ({ queryKey: ["analysis", id], queryFn: () => r.getMatchAnalysis(id), staleTime: Infinity })),
  });
}

/** Last N results of a team before an instant, most recent first. */
export function useForm(teamId: string | undefined, before: string | undefined, n = 5) {
  return useTeamMatches(teamId, { before, limit: n, status: "finished" });
}

export function useMatches(ids: string[]) {
  return useQueries({ queries: ids.map((id) => ({ queryKey: ["match", id], queryFn: () => r.getMatch(id) })) });
}

/** Matches of several days at once, in the order of `dates`. */
export function useMatchesByDates(dates: string[]) {
  return useQueries({
    queries: dates.map((d) => ({ queryKey: ["matches", "date", d], queryFn: () => r.getMatchesByDate(d) })),
  });
}
