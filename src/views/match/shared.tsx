"use client";

import { motion, useReducedMotionConfig } from "motion/react";
import type { Team } from "@/lib/contracts";
import { cn } from "cn";

/** Two values face to face: home bar grows left, away bar grows right. One side missing shows a dash; both missing hides the row. */
export function MirrorRow({
  label,
  home,
  away,
  format,
  higherIsBetter = true,
  note,
}: {
  label: string;
  home: number | null;
  away: number | null;
  format: (n: number) => string;
  higherIsBetter?: boolean;
  note?: string;
}) {
  const reduced = usePrefersReducedMotion();
  if (home === null && away === null) return null;
  const max = Math.max(home ?? 0, away ?? 0) || 1;
  const better = home !== null && away !== null && home !== away ? ((home > away) === higherIsBetter ? "home" : "away") : null;
  const bar = (v: number | null, side: "home" | "away") => (
    <div className={cn("flex h-1.5 flex-1 rounded-full bg-raised", side === "home" && "justify-end")}>
      {v !== null && (
        <motion.div
          className={cn("h-full rounded-full", side === "home" ? "bg-brand" : "bg-info", better && better !== side && "opacity-45")}
          initial={reduced ? false : { width: 0 }}
          style={reduced ? { width: `${(v / max) * 100}%` } : undefined}
          whileInView={{ width: `${(v / max) * 100}%` }}
          viewport={{ once: true }}
          transition={{ duration: 0.55, ease: [0.2, 0, 0, 1] }}
        />
      )}
    </div>
  );
  return (
    <div className="py-2">
      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px]">
        <span className={cn("num w-16 font-semibold", better === "home" ? "text-ink" : "text-subtle")}>{home === null ? <Dash /> : format(home)}</span>
        <span className="text-center text-xs text-faint">
          {label}
          {note && <span className="block text-[11px]">{note}</span>}
        </span>
        <span className={cn("num w-16 text-right font-semibold", better === "away" ? "text-ink" : "text-subtle")}>{away === null ? <Dash /> : format(away)}</span>
      </div>
      <div className="flex items-center gap-1.5">
        {bar(home, "home")}
        {bar(away, "away")}
      </div>
    </div>
  );
}

export function Dash({ reason = "Indisponível" }: { reason?: string }) {
  return (
    <span className="text-faint" title={reason}>
      —<span className="sr-only">{reason}</span>
    </span>
  );
}

export function TeamsLegend({ home, away, className }: { home?: Team; away?: Team; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between text-xs", className)}>
      <span className="flex items-center gap-1.5 font-medium text-ink">
        <span className="size-2 rounded-full bg-brand" aria-hidden />
        {home?.shortName}
      </span>
      <span className="flex items-center gap-1.5 font-medium text-ink">
        {away?.shortName}
        <span className="size-2 rounded-full bg-info" aria-hidden />
      </span>
    </div>
  );
}

/** Marks a figure as observed (counted from played matches) or estimated (model output). */
export function Kind({ kind }: { kind: "observado" | "estimado" }) {
  return (
    <span
      className={cn(
        "inline-flex h-[18px] items-center rounded-sm px-1.5 text-[10.5px] font-medium",
        kind === "estimado" ? "bg-info-soft text-info" : "bg-raised text-subtle",
      )}
      title={kind === "estimado" ? "Estimado pelo modelo" : "Contado nos jogos disputados"}
    >
      {kind === "estimado" ? "Estimado" : "Observado"}
    </span>
  );
}

export function SubHeading({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2">
      <h3 className="text-[13px] font-semibold text-ink">{children}</h3>
      {aside}
    </div>
  );
}

/** Honors the Matchday motion setting (through MotionConfig) and the OS preference. */
export function usePrefersReducedMotion() {
  return useReducedMotionConfig() ?? false;
}
