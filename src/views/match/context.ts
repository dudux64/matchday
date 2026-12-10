import type { Competition, Match, Projection, Team } from "@/lib/contracts";
import type { TabId } from "./tabs";

export type MatchCtx = {
  match: Match;
  home?: Team;
  away?: Team;
  comp?: Competition;
  projection?: Projection | null;
  goTo: (t: TabId) => void;
};
