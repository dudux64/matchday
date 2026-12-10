"use client";

import { useId, useState } from "react";
import type { Crest as CrestDef } from "@/lib/contracts";

const SHAPES: Record<CrestDef["shape"], string> = {
  shield: "M12 1.5 21 4.5V11c0 5.5-4 9.5-9 11.5C7 20.5 3 16.5 3 11V4.5Z",
  round: "M12 1.5a10.5 10.5 0 1 1 0 21 10.5 10.5 0 0 1 0-21Z",
  classic: "M3.5 2h17v10c0 5.5-4 9-8.5 10.5C7.5 21 3.5 17.5 3.5 12Z",
  diamond: "M12 1.5 22 12 12 22.5 2 12Z",
};

function Pattern({ pattern, color }: { pattern: CrestDef["pattern"]; color: string }) {
  switch (pattern) {
    case "stripes":
      return <g fill={color}>{[4.5, 10.5, 16.5].map((x) => <rect key={x} x={x} y={0} width={3} height={24} />)}</g>;
    case "hoops":
      return <g fill={color}>{[6, 12, 18].map((y) => <rect key={y} x={0} y={y} width={24} height={3} />)}</g>;
    case "half":
      return <rect x={12} y={0} width={12} height={24} fill={color} />;
    case "sash":
      return <polygon points="0,5 5,0 24,19 19,24" fill={color} />;
    case "chevron":
      return <path d="M0 7l12 8 12-8v5l-12 8L0 12Z" fill={color} />;
    default:
      return null;
  }
}

/** Generated club crest. Fictional clubs only: no real badges. */
export function Crest({ crest, size = 20, className, title }: { crest: CrestDef; size?: number; className?: string; title?: string }) {
  const id = useId();
  const [broken, setBroken] = useState(false);
  const d = SHAPES[crest.shape];
  if (crest.imageUrl && !broken)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- small external crest, Next image optimisation not needed
      <img src={crest.imageUrl} width={size} height={size} alt={title ?? ""} aria-hidden={title ? undefined : true} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBroken(true)} className={className} style={{ objectFit: "contain", width: size, height: size }} />
    );
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <defs>
        <clipPath id={id}>
          <path d={d} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <rect width={24} height={24} fill={crest.primary} />
        <Pattern pattern={crest.pattern} color={crest.secondary} />
      </g>
      <path d={d} fill="none" stroke="currentColor" strokeOpacity={0.18} strokeWidth={1} />
    </svg>
  );
}
