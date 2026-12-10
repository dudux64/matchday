import type { Metadata } from "next";
import { HistoryView } from "@/views/history";

export const metadata: Metadata = { title: "Histórico" };

export default function Page() {
  return <HistoryView />;
}
