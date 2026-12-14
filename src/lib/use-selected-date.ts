"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { todayISO } from "@/lib/data";
import { dateOf } from "@/lib/format";
import { useMatch } from "@/lib/queries";

const DATE_PAGES = ["/", "/jogos"];
const VALID = /^\d{4}-\d{2}-\d{2}$/;

/** The day the user is looking at, carried in `?data=YYYY-MM-DD` so it survives reloads and can be shared. */
export function useSelectedDate() {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const today = useMemo(() => todayISO(), []);
  const raw = sp.get("data");
  // On a match page the day shown is the match's own day (in Brasília time), not today.
  const matchId = pathname.match(/^\/partida\/([^/]+)/)?.[1] ?? "";
  const match = useMatch(matchId, !!matchId);
  const matchDay = match.data ? dateOf(match.data.kickoff) : null;
  const date = raw && VALID.test(raw) ? raw : (matchDay ?? today);

  const setDate = useCallback(
    (next: string) => {
      const onDatePage = DATE_PAGES.includes(pathname);
      const params = onDatePage ? new URLSearchParams(sp.toString()) : new URLSearchParams();
      if (next === today) params.delete("data");
      else params.set("data", next);
      const qs = params.toString();
      router.push(`${onDatePage ? pathname : "/jogos"}${qs ? `?${qs}` : ""}`, { scroll: false });
    },
    [pathname, router, sp, today],
  );

  return { date, today, isToday: date === today, setDate };
}

/** Update one or more query params in place (filters), without adding history entries. */
export function useQueryParams() {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const set = useCallback(
    (patch: Record<string, string | null | undefined>) => {
      const params = new URLSearchParams(sp.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === undefined || v === "") params.delete(k);
        else params.set(k, v);
      }
      const qs = params.toString();
      router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
    },
    [pathname, router, sp],
  );
  return { params: sp, set };
}
