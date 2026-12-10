"use client";

/**
 * Local preferences: favourites, motion, view options, sidebar state. Kept in localStorage for now;
 * the same shape can be moved to a Supabase `user_preferences` row later.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { useHydrated } from "./client-state";

export type MotionPref = "system" | "reduced" | "full";
export type Density = "comfortable" | "compact";

export type Preferences = {
  favoriteTeams: string[];
  favoriteMatches: string[];
  favoriteCompetitions: string[];
  motion: MotionPref;
  density: Density;
  showXg: boolean;
  showProbabilities: boolean;
  sidebarCollapsed: boolean;
};

const DEFAULTS: Preferences = {
  favoriteTeams: [],
  favoriteMatches: [],
  favoriteCompetitions: [],
  motion: "system",
  density: "comfortable",
  showXg: true,
  showProbabilities: true,
  sidebarCollapsed: false,
};

const KEY = "matchday:prefs:v1";

let state: Preferences = DEFAULTS;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) state = { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    state = DEFAULTS;
  }
}

function set(next: Partial<Preferences>) {
  state = { ...state, ...next };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked: keep in memory */
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

type Ctx = {
  prefs: Preferences;
  hydrated: boolean;
  update: (next: Partial<Preferences>) => void;
  toggle: (key: "favoriteTeams" | "favoriteMatches" | "favoriteCompetitions", id: string) => boolean;
};

const PrefsContext = createContext<Ctx | null>(null);

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const prefs = useSyncExternalStore(
    subscribe,
    () => {
      load();
      return state;
    },
    () => DEFAULTS,
  );
  const hydrated = useHydrated();

  // Reflect the motion preference on <html> so CSS and Motion agree.
  useEffect(() => {
    const el = document.documentElement;
    if (prefs.motion === "reduced") el.dataset.motion = "reduced";
    else delete el.dataset.motion;
    el.dataset.density = prefs.density;
  }, [prefs.motion, prefs.density]);

  const toggle = useCallback((key: "favoriteTeams" | "favoriteMatches" | "favoriteCompetitions", id: string) => {
    const list = state[key];
    const on = !list.includes(id);
    set({ [key]: on ? [...list, id] : list.filter((x) => x !== id) });
    return on;
  }, []);

  const value = useMemo(() => ({ prefs, hydrated, update: set, toggle }), [prefs, hydrated, toggle]);
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePreferences() {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error("usePreferences must be used inside PreferencesProvider");
  return ctx;
}
