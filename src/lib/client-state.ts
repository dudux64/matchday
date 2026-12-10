"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** True once the component renders in the browser (false during server render and hydration). */
export function useHydrated() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

/**
 * Current time, rounded down to `step` ms so the value stays stable between renders.
 * Re-renders subscribers when the rounded time moves on.
 */
export function useNow(step = 30_000) {
  return useSyncExternalStore(
    (notify) => {
      const id = window.setInterval(notify, Math.min(step, 15_000));
      return () => window.clearInterval(id);
    },
    () => Math.floor(Date.now() / step) * step,
    () => 0,
  );
}

/** Subscribe to a media query. Server render assumes `fallback`. */
export function useMediaQuery(query: string, fallback = false) {
  return useSyncExternalStore(
    (notify) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", notify);
      return () => mq.removeEventListener("change", notify);
    },
    () => window.matchMedia(query).matches,
    () => fallback,
  );
}
