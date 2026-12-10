"use client";

/**
 * Small theme store (light / dark / system). The class is set before paint by the inline script in
 * the root layout, so there is no flash; this provider only keeps React in sync and animates changes.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { useMediaQuery } from "./client-state";

export type ThemePref = "light" | "dark" | "system";
const KEY = "matchday:theme";

export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${KEY}")||"dark";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);var e=document.documentElement;e.classList.toggle("dark",d);e.style.colorScheme=d?"dark":"light";var p=JSON.parse(localStorage.getItem("matchday:prefs:v1")||"{}");if(p.motion==="reduced")e.dataset.motion="reduced";if(p.density)e.dataset.density=p.density;}catch(_){}})();`;

type Ctx = { theme: ThemePref; resolved: "light" | "dark"; setTheme: (t: ThemePref, origin?: { x: number; y: number }) => void };
const ThemeContext = createContext<Ctx | null>(null);

const listeners = new Set<() => void>();
function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => e.key === KEY && l();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}
function readTheme(): ThemePref {
  const v = localStorage.getItem(KEY);
  return v === "light" || v === "system" ? v : "dark";
}
function writeTheme(t: ThemePref) {
  localStorage.setItem(KEY, t);
  listeners.forEach((l) => l());
}

function apply(resolved: "light" | "dark") {
  const el = document.documentElement;
  el.classList.toggle("dark", resolved === "dark");
  el.style.colorScheme = resolved;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore<ThemePref>(subscribe, readTheme, () => "dark");
  const sysDark = useMediaQuery("(prefers-color-scheme: dark)", true);
  const resolved: "light" | "dark" = theme === "system" ? (sysDark ? "dark" : "light") : theme;

  useEffect(() => {
    apply(resolved);
  }, [resolved]);

  const setTheme = useCallback((t: ThemePref, origin?: { x: number; y: number }) => {
    const next = t === "system" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : t;
    const el = document.documentElement;
    const reduced = el.dataset.motion === "reduced" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
    if (!doc.startViewTransition || reduced) {
      apply(next);
      writeTheme(t);
      return;
    }
    if (origin) {
      el.style.setProperty("--vt-x", `${origin.x}px`);
      el.style.setProperty("--vt-y", `${origin.y}px`);
    }
    el.dataset.vt = "theme";
    const vt = doc.startViewTransition(() => {
      apply(next);
      writeTheme(t);
    });
    vt.ready.finally(() => setTimeout(() => delete el.dataset.vt, 500));
  }, []);

  const value = useMemo(() => ({ theme, resolved, setTheme }), [theme, resolved, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
