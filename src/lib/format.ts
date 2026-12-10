import { TIMEZONE } from "@/lib/data";

const tz = { timeZone: TIMEZONE } as const;

export const fmtTime = (iso: string) => new Intl.DateTimeFormat("pt-BR", { ...tz, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

/** "quarta-feira, 9 de dezembro" */
export const fmtLongDate = (isoDate: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${isoDate}T12:00:00Z`));

/** "qua, 9 dez" */
export const fmtShortDate = (isoDate: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" })
    .format(new Date(`${isoDate}T12:00:00Z`))
    .replace(/\./g, "");

/** "09/12/2026" */
export const fmtNumericDate = (iso: string) => new Intl.DateTimeFormat("pt-BR", { ...tz, day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso));

/** "9 dez" from a datetime */
export const fmtDayMonth = (iso: string) => {
  const parts = new Intl.DateTimeFormat("pt-BR", { ...tz, day: "numeric", month: "short" }).formatToParts(new Date(iso));
  const get = (k: string) => parts.find((x) => x.type === k)?.value ?? "";
  return `${get("day")} ${get("month").replace(".", "")}`;
};

/** "25/09/26" */
export const fmtShortNumeric = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { ...tz, day: "2-digit", month: "2-digit", year: "2-digit" }).format(new Date(iso));

export const dateOf = (iso: string) => new Intl.DateTimeFormat("en-CA", { ...tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));

export function fmtPct(x: number | null | undefined, digits = 0) {
  if (x === null || x === undefined || Number.isNaN(x)) return "—";
  return `${(x * 100).toFixed(digits).replace(".", ",")}%`;
}

export function fmtNum(x: number | null | undefined, digits = 1) {
  if (x === null || x === undefined || Number.isNaN(x)) return "—";
  return x.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function fmtInt(x: number | null | undefined) {
  if (x === null || x === undefined) return "—";
  return x.toLocaleString("pt-BR");
}

export function fmtSigned(x: number, digits = 0) {
  const s = Math.abs(x).toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return x > 0 ? `+${s}` : x < 0 ? `−${s}` : s;
}

export function relativeDay(isoDate: string, today: string) {
  const d = (Date.parse(`${isoDate}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000;
  if (d === 0) return "Hoje";
  if (d === -1) return "Ontem";
  if (d === 1) return "Amanhã";
  return null;
}

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
