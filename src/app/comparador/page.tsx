import type { Metadata } from "next";
import { ComparatorView } from "@/views/comparator";

export const metadata: Metadata = { title: "Comparador" };

export default function Page() {
  return <ComparatorView />;
}
