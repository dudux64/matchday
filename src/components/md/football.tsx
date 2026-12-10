"use client";

import { Star } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import type { Projection, ResultLetter } from "@/lib/contracts";
import { fmtPct } from "@/lib/format";
import { usePreferences } from "@/lib/preferences";
import { cn } from "cn";

const LETTER: Record<ResultLetter, { cls: string; name: string }> = {
  V: { cls: "bg-win text-ground", name: "vitória" },
  E: { cls: "bg-draw/70 text-ground", name: "empate" },
  D: { cls: "bg-loss text-ground", name: "derrota" },
};

/** Last results, most recent on the right. */
export function FormStrip({ results, size = "md", className }: { results: ResultLetter[]; size?: "sm" | "md"; className?: string }) {
  const ordered = [...results].reverse();
  if (!results.length) return <span className="text-xs text-faint">Sem jogos</span>;
  return (
    <span className={cn("inline-flex gap-[3px]", className)} aria-label={`Últimos resultados, do mais antigo ao mais recente: ${ordered.map((r) => LETTER[r].name).join(", ")}`} role="img">
      {ordered.map((r, i) => (
        <span
          key={i}
          aria-hidden
          className={cn("grid place-items-center rounded-[3px] font-semibold", LETTER[r].cls, size === "sm" ? "size-4 text-[9.5px]" : "size-[18px] text-[10.5px]")}
        >
          {r}
        </span>
      ))}
    </span>
  );
}

/** The 1X2 strip: the signature element of Matchday. Widths animate in once. */
export function OutcomeBar({ outcome, labels, size = "md", showValues = true, className }: { outcome: Projection["outcome"]; labels?: [string, string, string]; size?: "sm" | "md" | "lg"; showValues?: boolean; className?: string }) {
  const parts = [
    { key: "home", v: outcome.home, cls: "bg-brand", label: labels?.[0] ?? "Mandante" },
    { key: "draw", v: outcome.draw, cls: "bg-control", label: labels?.[1] ?? "Empate" },
    { key: "away", v: outcome.away, cls: "bg-info", label: labels?.[2] ?? "Visitante" },
  ];
  const h = size === "sm" ? "h-1.5" : size === "lg" ? "h-2.5" : "h-2";
  return (
    <div className={cn("w-full", className)}>
      <div className={cn("flex w-full gap-[2px] overflow-hidden rounded-full", h)} role="img" aria-label={parts.map((p) => `${p.label} ${fmtPct(p.v)}`).join(", ")}>
        {parts.map((p, i) => (
          <motion.span
            key={p.key}
            className={cn("h-full", p.cls, i === 0 && "rounded-l-full", i === 2 && "rounded-r-full")}
            initial={{ flexGrow: 0.0001, flexBasis: 0 }}
            animate={{ flexGrow: Math.max(p.v, 0.001) }}
            transition={{ duration: 0.6, ease: [0.2, 0, 0, 1], delay: 0.05 * i }}
          />
        ))}
      </div>
      {showValues && (
        <div className="num mt-1.5 flex justify-between text-xs" aria-hidden>
          <span className="text-ink">{fmtPct(outcome.home)}</span>
          <span className="text-subtle">{fmtPct(outcome.draw)}</span>
          <span className="text-ink">{fmtPct(outcome.away)}</span>
        </div>
      )}
    </div>
  );
}

export function FavoriteButton({ kind, id, label, className, size = "md" }: { kind: "favoriteTeams" | "favoriteMatches"; id: string; label: string; className?: string; size?: "sm" | "md" }) {
  const { prefs, toggle, hydrated } = usePreferences();
  const on = hydrated && prefs[kind].includes(id);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Remover ${label} dos favoritos` : `Adicionar ${label} aos favoritos`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const now = toggle(kind, id);
        toast(now ? `${label} adicionado aos favoritos` : `${label} removido dos favoritos`);
      }}
      className={cn(
        "grid shrink-0 place-items-center rounded-md transition-colors hover:bg-raised",
        size === "sm" ? "size-7" : "size-8",
        on ? "text-warn" : "text-faint hover:text-subtle",
        className,
      )}
    >
      <motion.span key={String(on)} initial={on ? { scale: 0.6 } : false} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 600, damping: 18 }} className="grid place-items-center">
        <Star className={size === "sm" ? "size-[15px]" : "size-4"} strokeWidth={1.8} fill={on ? "currentColor" : "none"} />
      </motion.span>
    </button>
  );
}

export function LiveDot({ minute }: { minute: number | null }) {
  return (
    <span className="num inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-loss">
      <span className="size-1.5 rounded-full bg-loss" aria-hidden />
      {minute !== null ? `${minute}’` : "Ao vivo"}
      <span className="sr-only">ao vivo</span>
    </span>
  );
}
