import { CalendarDays, GitCompareArrows, History, LayoutGrid, Settings, Star, Trophy, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; short: string; icon: LucideIcon; mobile: boolean };

export const NAV: NavItem[] = [
  { href: "/", label: "Visão geral", short: "Início", icon: LayoutGrid, mobile: true },
  { href: "/jogos", label: "Jogos do dia", short: "Jogos", icon: CalendarDays, mobile: true },
  { href: "/competicoes", label: "Competições", short: "Ligas", icon: Trophy, mobile: false },
  { href: "/comparador", label: "Comparador", short: "Comparar", icon: GitCompareArrows, mobile: true },
  { href: "/historico", label: "Histórico", short: "Histórico", icon: History, mobile: false },
  { href: "/favoritos", label: "Favoritos", short: "Favoritos", icon: Star, mobile: true },
  { href: "/configuracoes", label: "Configurações", short: "Ajustes", icon: Settings, mobile: false },
];

export function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/jogos") return pathname.startsWith("/jogos") || pathname.startsWith("/partida");
  return pathname.startsWith(href);
}
