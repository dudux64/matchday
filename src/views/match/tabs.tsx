"use client";

import { motion } from "motion/react";
import { useEffect, useRef } from "react";
import { cn } from "cn";
import { DATA_SOURCE } from "@/lib/data";

const ALL_TABS = [
  { id: "visao", label: "Visão geral" },
  { id: "forma", label: "Forma" },
  { id: "casa-fora", label: "Casa e fora" },
  { id: "estatisticas", label: "Estatísticas" },
  { id: "confronto", label: "Confronto direto" },
  { id: "jogadores", label: "Jogadores" },
  { id: "projecoes", label: "Projeções" },
  { id: "analise", label: "Análise" },
] as const;
export type TabId = (typeof ALL_TABS)[number]["id"];
/** The free real-data source has no squads: the players tab only exists in demo mode. */
export const TABS = ALL_TABS.filter((t) => DATA_SOURCE === "demo" || t.id !== "jogadores");

export function MatchTabs({ value, onChange }: { value: TabId; onChange: (t: TabId) => void }) {
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-tab="${value}"]`);
    el?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [value]);

  return (
    <div className="sticky top-14 z-20 -mx-4 border-b border-rule bg-ground px-4 sm:-mx-6 sm:px-6">
      <div ref={listRef} role="tablist" aria-label="Seções da análise" className="no-scrollbar flex gap-1 overflow-x-auto">
        {TABS.map((t, i) => {
          const on = t.id === value;
          return (
            <button
              key={t.id}
              id={`aba-${t.id}`}
              data-tab={t.id}
              role="tab"
              type="button"
              aria-selected={on}
              aria-controls={`painel-${t.id}`}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(t.id)}
              onKeyDown={(e) => {
                let j = -1;
                if (e.key === "ArrowRight") j = (i + 1) % TABS.length;
                if (e.key === "ArrowLeft") j = (i - 1 + TABS.length) % TABS.length;
                if (e.key === "Home") j = 0;
                if (e.key === "End") j = TABS.length - 1;
                if (j < 0) return;
                e.preventDefault();
                onChange(TABS[j].id);
                document.getElementById(`aba-${TABS[j].id}`)?.focus();
              }}
              className={cn("relative h-11 shrink-0 px-3 text-[13.5px] font-medium whitespace-nowrap transition-colors", on ? "text-ink" : "text-faint hover:text-subtle")}
            >
              {t.label}
              {on && <motion.span layoutId="match-tab" className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-brand" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
