import type { Metadata } from "next";
import { CompetitionsView } from "@/views/competitions";

export const metadata: Metadata = { title: "Competições" };

export default function Page() {
  return <CompetitionsView />;
}
