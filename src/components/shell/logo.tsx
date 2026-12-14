/**
 * The Matchday mark: the centre circle with the halfway line through it and the centre spot,
 * drawn in the one accent colour (gold).
 */
export function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="shrink-0">
      <circle cx="12" cy="12" r="9.25" fill="none" strokeWidth="1.75" className="stroke-brand" />
      <path d="M12 2v20" strokeWidth="1.75" className="stroke-brand" />
      <circle cx="12" cy="12" r="2.25" className="fill-brand" />
    </svg>
  );
}

export function Logo({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <LogoMark />
      {!collapsed && <span className="text-[17px] leading-none font-semibold tracking-[-0.02em] text-ink">Matchday</span>}
    </span>
  );
}
