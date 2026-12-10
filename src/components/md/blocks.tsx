"use client";

import { AlertTriangle, RotateCw } from "lucide-react";
import { cn } from "cn";
import { DATA_SOURCE } from "@/lib/data";

export function PageHeader({ title, description, actions, className }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <header className={cn("flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold leading-7 tracking-[-0.015em] text-ink sm:text-2xl">{title}</h1>
        {description && <div className="mt-1 text-[13.5px] text-subtle">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Page({ children, className, wide = false }: { children: React.ReactNode; className?: string; wide?: boolean }) {
  return <div className={cn("mx-auto w-full px-4 pt-5 pb-8 sm:px-6 sm:pt-7", wide ? "max-w-[1440px]" : "max-w-[1240px]", className)}>{children}</div>;
}

export function Panel({
  title,
  aside,
  children,
  className,
  bodyClassName,
  id,
  as: As = "section",
}: {
  title?: React.ReactNode;
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
  as?: "section" | "div" | "article";
}) {
  const headingId = id ? `${id}-titulo` : undefined;
  return (
    <As id={id} aria-labelledby={title ? headingId : undefined} className={cn("rounded-lg border border-rule bg-surface", className)}>
      {(title || aside) && (
        <div className="flex min-h-11 items-center justify-between gap-3 border-b border-rule px-4 py-2.5">
          {title && (
            <h2 id={headingId} className="text-[13.5px] font-semibold text-ink">
              {title}
            </h2>
          )}
          {aside && <div className="flex items-center gap-2 text-xs text-faint">{aside}</div>}
        </div>
      )}
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </As>
  );
}

export function Skel({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skel rounded-md", className)} />;
}

export function Loading({ rows = 4, className, label = "Carregando" }: { rows?: number; className?: string; label?: string }) {
  return (
    <div className={cn("flex flex-col gap-2.5", className)} role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <Skel key={i} className="h-10 w-full" />
      ))}
    </div>
  );
}

export function ErrorState({ message = "Não foi possível carregar estes dados.", onRetry, className }: { message?: string; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={cn("flex flex-col items-start gap-3 rounded-md border border-loss/30 bg-loss-soft px-4 py-3 text-[13.5px]", className)}>
      <p className="flex items-center gap-2 font-medium text-ink">
        <AlertTriangle className="size-4 text-loss" aria-hidden />
        {message}
      </p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-rule bg-surface px-3 text-[13px] font-medium text-ink hover:bg-raised">
          <RotateCw className="size-3.5" aria-hidden />
          Tentar de novo
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, hint, action, className }: { title: string; hint?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-start gap-1.5 px-1 py-6", className)}>
      <p className="text-[14px] font-medium text-ink">{title}</p>
      {hint && <p className="max-w-prose text-[13.5px] text-subtle">{hint}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/** Grey dash with an accessible explanation: the standard rendering of a missing value. */
export function Unavailable({ reason = "Indisponível nesta competição" }: { reason?: string }) {
  return (
    <span className="text-faint" title={reason}>
      —<span className="sr-only">{reason}</span>
    </span>
  );
}

export function DemoTag({ className }: { className?: string }) {
  if (DATA_SOURCE !== "demo") return null;
  return <span className={cn("inline-flex h-5 items-center rounded-sm border border-rule px-1.5 text-[11px] font-medium text-faint", className)}>Demonstração</span>;
}

/** Segmented control (radio group). */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  size = "md",
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode }[];
  label: string;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("inline-flex rounded-md border border-rule bg-surface p-0.5", className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
              e.preventDefault();
              const i = options.findIndex((x) => x.value === value);
              const next = options[(i + (e.key === "ArrowRight" ? 1 : options.length - 1)) % options.length];
              onChange(next.value);
              const sib = (e.currentTarget.parentElement?.children[options.indexOf(next)] as HTMLElement | undefined);
              sib?.focus();
            }}
            tabIndex={on ? 0 : -1}
            className={cn(
              "rounded-[5px] font-medium whitespace-nowrap transition-colors",
              size === "sm" ? "h-7 px-2.5 text-[12.5px]" : "h-8 px-3 text-[13px]",
              on ? "bg-active text-ink" : "text-subtle hover:text-ink",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Row of headline figures in one divided container (no card-per-number). */
export function Figures({ items, className }: { items: { label: string; value: React.ReactNode; sub?: React.ReactNode }[]; className?: string }) {
  return (
    // One container split by 1px dividers (the gap shows the rule colour). Two columns below lg, all in
    // one row above; an odd last cell takes the full width so no half-row is left empty.
    <dl
      className={cn(
        "grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-rule bg-rule lg:grid-cols-[repeat(var(--n),minmax(0,1fr))]",
        "max-lg:[&>div:last-child:nth-child(odd)]:col-span-2",
        className,
      )}
      style={{ "--n": items.length } as React.CSSProperties}
    >
      {items.map((it) => (
        <div key={it.label} className="flex flex-col gap-1 bg-surface px-4 py-3.5">
          <dt className="text-xs text-faint">{it.label}</dt>
          <dd className="display num text-[28px] font-semibold leading-8 text-ink">{it.value}</dd>
          {it.sub && <dd className="text-xs text-subtle">{it.sub}</dd>}
        </div>
      ))}
    </dl>
  );
}
