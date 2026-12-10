"use client";

import { ptBR } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { addDays } from "@/lib/data";
import { capitalize, fmtShortDate, relativeDay } from "@/lib/format";
import { useMatchCalendar } from "@/lib/queries";
import { useSelectedDate } from "@/lib/use-selected-date";
import { cn } from "cn";

const toDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function DateControl({ compact = false }: { compact?: boolean }) {
  const { date, today, isToday, setDate } = useSelectedDate();
  const [open, setOpen] = useState(false);
  const cal = useMatchCalendar(addDays(today, -400), addDays(today, 120));
  const matchDays = Object.keys(cal.data ?? {}).map(toDate);
  const rel = relativeDay(date, today);
  const label = rel ? `${rel}, ${fmtShortDate(date).split(", ")[1] ?? ""}` : capitalize(fmtShortDate(date));

  const btn = "grid size-8 place-items-center rounded-md text-subtle transition-colors hover:bg-raised hover:text-ink";
  return (
    <div className="flex items-center gap-0.5" role="group" aria-label="Data">
      <button type="button" className={btn} onClick={() => setDate(addDays(date, -1))} aria-label="Dia anterior">
        <ChevronLeft className="size-4" />
      </button>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <button
              type="button"
              aria-label={`Escolher data. Selecionada: ${label}`}
              className={cn("num h-8 whitespace-nowrap rounded-md px-2.5 text-[13px] font-medium text-ink transition-colors hover:bg-raised", compact ? "min-w-0" : "min-w-[116px]")}
            />
          }
        >
          {label}
        </PopoverTrigger>
        <PopoverContent align="center" className="w-auto p-1">
          <Calendar
            mode="single"
            locale={ptBR}
            selected={toDate(date)}
            defaultMonth={toDate(date)}
            onSelect={(d) => {
              if (d) {
                setDate(toIso(d));
                setOpen(false);
              }
            }}
            modifiers={{ hasMatches: matchDays, today: toDate(today) }}
            modifiersClassNames={{ hasMatches: "md-has-matches" }}
          />
          {!isToday && (
            <button
              type="button"
              onClick={() => {
                setDate(today);
                setOpen(false);
              }}
              className="mx-1 mb-1 h-8 rounded-md border border-rule text-[13px] font-medium text-ink hover:bg-raised"
            >
              Voltar para hoje
            </button>
          )}
        </PopoverContent>
      </Popover>
      <button type="button" className={btn} onClick={() => setDate(addDays(date, 1))} aria-label="Próximo dia">
        <ChevronRight className="size-4" />
      </button>
      {!isToday && !compact && (
        <button type="button" onClick={() => setDate(today)} className="ml-1 h-8 rounded-md px-2.5 text-[13px] font-medium text-brand hover:bg-raised">
          Hoje
        </button>
      )}
    </div>
  );
}
