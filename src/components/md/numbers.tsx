"use client";

import { animate, useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";

function prefersReduced() {
  return document.documentElement.dataset.motion === "reduced" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const defaultFormat = (n: number) => Math.round(n).toLocaleString("pt-BR");

/** Counts up when it enters the viewport and whenever the value changes. Screen readers get the final value. */
export function AnimatedNumber({ value, format = defaultFormat, className }: { value: number; format?: (n: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [shown, setShown] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    if (!inView) return;
    const c = animate(from.current, value, {
      duration: prefersReduced() ? 0 : 0.7,
      ease: [0.2, 0, 0, 1],
      onUpdate: (n) => {
        from.current = n;
        setShown(n);
      },
    });
    return () => c.stop();
  }, [value, inView]);

  return (
    <span ref={ref} className={className}>
      <span aria-hidden>{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}
