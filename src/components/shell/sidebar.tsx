"use client";

import { DATA_SOURCE } from "@/lib/data";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { fmtNumericDate, fmtTime } from "@/lib/format";
import { usePreferences } from "@/lib/preferences";
import { useMeta } from "@/lib/queries";
import { cn } from "cn";
import { Logo } from "./logo";
import { isActive, NAV } from "./nav";

export function Sidebar() {
  const pathname = usePathname();
  const { prefs, update, hydrated } = usePreferences();
  const collapsed = hydrated && prefs.sidebarCollapsed;
  const meta = useMeta();

  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 64 : 228 }}
      transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
      className="sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-rule bg-ground lg:flex"
    >
      <div className={cn("flex h-14 items-center", collapsed ? "justify-center" : "px-5")}>
        <Link href="/" className="rounded-md" aria-label="Matchday, visão geral">
          <Logo collapsed={collapsed} />
        </Link>
      </div>

      <nav aria-label="Menu principal" className="flex-1 overflow-y-auto overflow-x-hidden px-2 py-3">
        <ul className="flex flex-col gap-0.5">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Tooltip disabled={!collapsed}>
                  <TooltipTrigger
                    render={
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "relative flex h-9 items-center gap-3 rounded-md text-[13.5px] transition-colors",
                          collapsed ? "justify-center" : "px-3",
                          active ? "text-ink" : "text-subtle hover:bg-raised hover:text-ink",
                        )}
                      />
                    }
                  >
                    {active && (
                      <motion.span
                        layoutId="sidebar-active"
                        className="absolute inset-0 rounded-md bg-active"
                        transition={{ type: "spring", stiffness: 520, damping: 42 }}
                      />
                    )}
                    <Icon className={cn("relative size-[17px] shrink-0", active && "text-brand")} strokeWidth={1.8} aria-hidden />
                    {!collapsed && <span className="relative truncate font-medium">{item.label}</span>}
                    {collapsed && <span className="sr-only">{item.label}</span>}
                  </TooltipTrigger>
                  <TooltipContent side="right">{item.label}</TooltipContent>
                </Tooltip>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-rule px-2 py-3">
        {!collapsed && (
          <div className="mb-2 px-3 text-xs leading-5 text-faint">
            <p className="font-medium text-subtle">{DATA_SOURCE === "demo" ? "Dados de demonstração" : "Dados reais · football-data.org"}</p>
            {meta.data ? (
              <p className="num">{`Atualizado ${meta.data.isDemo ? "" : `em ${fmtNumericDate(meta.data.lastUpdated)} `}às ${fmtTime(meta.data.lastUpdated)}`}</p>
            ) : (
              <p className="skel mt-1 h-3.5 w-40" aria-hidden />
            )}
          </div>
        )}
        <Tooltip disabled={!collapsed}>
          <TooltipTrigger
            render={
              <button
                type="button"
                onClick={() => update({ sidebarCollapsed: !prefs.sidebarCollapsed })}
                aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
                aria-expanded={!collapsed}
                className={cn(
                  "flex h-9 w-full items-center gap-3 rounded-md text-[13px] text-subtle transition-colors hover:bg-raised hover:text-ink",
                  collapsed ? "justify-center" : "px-3",
                )}
              />
            }
          >
            {collapsed ? <PanelLeftOpen className="size-[17px]" strokeWidth={1.8} /> : <PanelLeftClose className="size-[17px]" strokeWidth={1.8} />}
            {!collapsed && <span>Recolher menu</span>}
          </TooltipTrigger>
          <TooltipContent side="right">Expandir menu</TooltipContent>
        </Tooltip>
      </div>
    </motion.aside>
  );
}
