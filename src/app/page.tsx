import type { Metadata } from "next";
import { OverviewView } from "@/views/overview";

export const metadata: Metadata = { title: "Visão geral" };

export default function Home() {
  return <OverviewView />;
}
