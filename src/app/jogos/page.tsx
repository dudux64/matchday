import type { Metadata } from "next";
import { MatchesView } from "@/views/matches";

export const metadata: Metadata = { title: "Jogos do dia" };

export default function Page() {
  return <MatchesView />;
}
