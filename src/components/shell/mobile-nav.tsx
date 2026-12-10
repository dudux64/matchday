"use client";

import { MoreHorizontal } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "cn";
import { isActive, NAV } from "./nav";

export function MobileNav() {
  const pathname = usePathname();
  const [more, setMore] = useState(false);
  const main = NAV.filter((n) => n.mobile);
  const rest = NAV.filter((n) => !n.mobile);
  const restActive = rest.some((n) => isActive(pathname, n.href));

  const cell = "relative flex flex-1 flex-col items-center justify-center gap-1 pt-2 pb-1.5 text-[11px] font-medium";
  return (
    <>
      <nav
        aria-label="Navegação"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-surface/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <ul className="flex">
          {main.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href} className="flex flex-1">
                <Link href={item.href} aria-current={active ? "page" : undefined} className={cn(cell, active ? "text-ink" : "text-faint")}>
                  {active && <motion.span layoutId="tab-active" className="absolute top-0 h-[2px] w-8 rounded-full bg-brand" />}
                  <item.icon className="size-5" strokeWidth={active ? 2 : 1.7} aria-hidden />
                  {item.short}
                </Link>
              </li>
            );
          })}
          <li className="flex flex-1">
            <button type="button" onClick={() => setMore(true)} className={cn(cell, restActive ? "text-ink" : "text-faint")} aria-haspopup="dialog">
              {restActive && <motion.span layoutId="tab-active" className="absolute top-0 h-[2px] w-8 rounded-full bg-brand" />}
              <MoreHorizontal className="size-5" strokeWidth={1.7} aria-hidden />
              Mais
            </button>
          </li>
        </ul>
      </nav>
      <Sheet open={more} onOpenChange={setMore}>
        <SheetContent side="bottom" className="rounded-t-xl pb-[calc(env(safe-area-inset-bottom)+12px)]">
          <SheetHeader className="px-4 pt-4">
            <SheetTitle>Mais</SheetTitle>
          </SheetHeader>
          <ul className="flex flex-col px-2">
            {rest.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setMore(false)}
                  className={cn("flex h-12 items-center gap-3 rounded-md px-3 text-[15px]", isActive(pathname, item.href) ? "bg-active text-ink" : "text-subtle")}
                >
                  <item.icon className="size-5" strokeWidth={1.8} aria-hidden />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </SheetContent>
      </Sheet>
    </>
  );
}
