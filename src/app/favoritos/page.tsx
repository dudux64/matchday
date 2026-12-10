import type { Metadata } from "next";
import { FavoritesView } from "@/views/favorites";

export const metadata: Metadata = { title: "Favoritos" };

export default function Page() {
  return <FavoritesView />;
}
