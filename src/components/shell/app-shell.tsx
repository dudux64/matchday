"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { CommandSearch, SearchButton, useSearchShortcut } from "./command-search";
import { DateControl } from "./date-control";
import { Logo } from "./logo";
import { MobileNav } from "./mobile-nav";
import { Sidebar } from "./sidebar";
import { ThemeToggle } from "./theme-toggle";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [searchOpen, setSearchOpen] = useState(false);
  const openSearch = useCallback(() => setSearchOpen(true), []);
  useSearchShortcut(openSearch);

  return (
    <div className="flex min-h-dvh">
      <a href="#conteudo" className="sr-only z-50 rounded-md bg-surface px-3 py-2 focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Pular para o conteúdo
      </a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-rule bg-ground px-3 sm:px-5 lg:gap-4">
          <Link href="/" className="rounded-md lg:hidden" aria-label="Matchday, visão geral">
            <Logo />
          </Link>
          <SearchButton onClick={openSearch} />
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <div className="hidden sm:block">
              <DateControl />
            </div>
            <div className="sm:hidden">
              <DateControl compact />
            </div>
            <ThemeToggle />
          </div>
        </header>
        <main id="conteudo" className="flex-1 pb-[calc(76px+env(safe-area-inset-bottom))] lg:pb-10">
          {children}
        </main>
      </div>
      <MobileNav />
      <CommandSearch open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}
