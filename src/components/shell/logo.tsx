/**
 * The Matchday mark: the centre circle split by the halfway line, its two halves in the colours the
 * whole site uses for the two sides of a match (home green, away blue), with the centre spot between.
 */
export function LogoMark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="shrink-0">
      <path d="M11 2.05A10 10 0 0 0 11 21.95Z" className="fill-brand" />
      <path d="M13 2.05A10 10 0 0 1 13 21.95Z" className="fill-info" />
      <circle cx="12" cy="12" r="2.4" className="fill-ink" />
    </svg>
  );
}

export function Logo({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <LogoMark />
      {!collapsed && <span className="display text-[21px] leading-none font-bold tracking-[-0.01em] text-ink lowercase">matchday</span>}
    </span>
  );
}
