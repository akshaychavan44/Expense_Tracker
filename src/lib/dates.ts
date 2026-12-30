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

/** True for a real calendar date written as YYYY-MM-DD. */
export function isDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function formatDay(day: string, now = today()): string {
  if (day === now) return "Today";
  if (day === addDays(now, -1)) return "Yesterday";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    ...(day.slice(0, 4) === now.slice(0, 4) ? { weekday: "short" } : { year: "numeric" }),
  }).format(new Date(`${day}T00:00:00Z`));
}

export function formatMonth(day: string): string {
  return new Intl.DateTimeFormat("en-IN", {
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
