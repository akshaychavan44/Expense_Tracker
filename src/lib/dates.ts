import { SPEECH_CODES, type Language } from "./language";

// The shop's day is the Indian calendar day, wherever the server runs.
const ZONE = "Asia/Kolkata";

export function today(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(now);
}

export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Dates in Marathi keep the digits used everywhere else in the app. */
export const locale = (language: Language) => `${SPEECH_CODES[language]}-u-nu-latn`;

/** True for a real calendar date written as YYYY-MM-DD. */
export function isDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function formatDay(day: string, language: Language = "en", now = today()): string {
  if (day === now) return language === "mr" ? "आज" : "Today";
  if (day === addDays(now, -1)) return language === "mr" ? "काल" : "Yesterday";
  return new Intl.DateTimeFormat(locale(language), {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    ...(day.slice(0, 4) === now.slice(0, 4) ? { weekday: "short" } : { year: "numeric" }),
  }).format(new Date(`${day}T00:00:00Z`));
}

export function formatMonth(day: string, language: Language = "en"): string {
  return new Intl.DateTimeFormat(locale(language), {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(new Date(`${day}T00:00:00Z`));
}

export function formatTime(timestamp: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: ZONE,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp));
}
