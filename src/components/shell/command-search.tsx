"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useState } from "react";
import { Crest } from "@/components/crest";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { dateOf, fmtShortDate, fmtTime } from "@/lib/format";
import { useCompetitionMap, useSearch, useTeamMap } from "@/lib/queries";
import { NAV } from "./nav";

function normalise(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function useSearchShortcut(onOpen: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        onOpen();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onOpen]);
}

export function CommandSearch({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const search = useSearch(deferred);
  const teams = useTeamMap();
  const comps = useCompetitionMap();
  const pages = NAV.filter((n) => !query || normalise(n.label).includes(normalise(query)));

  const go = (href: string) => {
    onOpenChange(false);
    setQuery("");
    router.push(href);
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title="Buscar" description="Busque clubes, jogos e páginas" className="sm:max-w-lg">
      <Command shouldFilter={false}>
        <CommandInput placeholder="Buscar clube, cidade ou página…" value={query} onValueChange={setQuery} />
        <CommandList className="max-h-[min(60dvh,420px)]">
          {query && !search.isFetching && search.data && !search.data.teams.length && !pages.length && (
            <CommandEmpty>Nada encontrado para “{query}”.</CommandEmpty>
          )}
          {!!search.data?.teams.length && query && (
            <CommandGroup heading="Clubes">
              {search.data.teams.map((t) => (
                <CommandItem key={t.id} value={`team-${t.id}`} onSelect={() => go(`/comparador?a=${t.id}`)}>
                  <Crest crest={t.crest} size={18} />
                  <span className="flex-1 truncate">{t.shortName}</span>
                  <span className="text-xs text-faint">{comps.get(t.competitionId)?.shortName}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {!!search.data?.matches.length && query && (
            <CommandGroup heading="Próximos jogos">
              {search.data.matches.map((m) => {
                const h = teams.get(m.homeTeamId);
                const a = teams.get(m.awayTeamId);
                return (
                  <CommandItem key={m.id} value={`match-${m.id}`} onSelect={() => go(`/partida/${m.id}`)}>
                    <span className="num w-[86px] shrink-0 text-xs text-faint">
                      {fmtShortDate(dateOf(m.kickoff)).split(", ")[1]} · {fmtTime(m.kickoff)}
                    </span>
                    <span className="flex-1 truncate">
                      {h?.shortName} × {a?.shortName}
                    </span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          )}
          {!!pages.length && (
            <CommandGroup heading="Páginas">
              {pages.map((p) => (
                <CommandItem key={p.href} value={`page-${p.href}`} onSelect={() => go(p.href)}>
                  <p.icon className="size-4 text-subtle" strokeWidth={1.8} />
                  <span>{p.label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
        <div className="flex items-center gap-3 border-t border-rule px-3 py-2 text-xs text-faint">
          <span><kbd className="font-sans">↑↓</kbd> navegar</span>
          <span><kbd className="font-sans">Enter</kbd> abrir</span>
          <span><kbd className="font-sans">Esc</kbd> fechar</span>
        </div>
      </Command>
    </CommandDialog>
  );
}

export function SearchButton({ onClick }: { onClick: () => void }) {
  return (
    <>
      <button
        type="button"
        onClick={onClick}
        className="hidden h-9 w-full max-w-[420px] items-center gap-2 rounded-md border border-rule bg-surface px-3 text-[13px] text-faint transition-colors hover:border-control hover:text-subtle md:flex"
      >
        <Search className="size-4" strokeWidth={1.8} />
        <span className="flex-1 text-left">Buscar clube ou jogo</span>
        <kbd className="num rounded border border-rule px-1.5 font-sans text-[11px]">Ctrl K</kbd>
      </button>
      <button type="button" onClick={onClick} aria-label="Buscar" className="grid size-9 place-items-center rounded-md text-subtle hover:bg-raised hover:text-ink md:hidden">
        <Search className="size-[18px]" strokeWidth={1.8} />
      </button>
    </>
  );
}
