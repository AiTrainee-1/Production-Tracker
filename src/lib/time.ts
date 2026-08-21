/**
 * All shift/hour timings are stored as plain `time` values in factory-local
 * time. Vercel runs in UTC, so every "what time is it now" question has to be
 * answered in the factory timezone explicitly - never with the raw host clock.
 */
export const FACTORY_TZ =
  process.env.NEXT_PUBLIC_FACTORY_TIMEZONE?.trim() || "Asia/Kolkata";

const partsFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: FACTORY_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export type FactoryNow = {
  /** ISO date in factory time, e.g. "2026-08-21" */
  date: string;
  /** Minutes since factory-local midnight */
  minutes: number;
  /** e.g. "14:35" */
  clock: string;
};

export function factoryNow(at: Date = new Date()): FactoryNow {
  const parts = partsFormatter.formatToParts(at);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "00";

  const hour = Number(get("hour")) % 24;
  const minute = Number(get("minute"));

  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: hour * 60 + minute,
    clock: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
  };
}

export function todayInFactory(): string {
  return factoryNow().date;
}

/** "08:30" or "08:30:00" -> 510 */
export function toMinutes(time: string): number {
  const [h = "0", m = "0"] = time.split(":");
  return Number(h) * 60 + Number(m);
}

/** 510 -> "08:30" */
export function toTimeString(minutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(minutes)));
  const h = Math.floor(clamped / 60) % 24;
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** "13:20:00" -> "1:20 PM" */
export function formatClock(time: string): string {
  const total = toMinutes(time);
  const h24 = Math.floor(total / 60);
  const m = total % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function formatRange(start: string, end: string): string {
  return `${formatClock(start)} – ${formatClock(end)}`;
}

/** "2026-08-21" -> "21 Aug 2026" */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "—";
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  return `${d} ${months[m - 1]} ${y}`;
}

/** Offset an ISO date string by whole days without timezone drift. */
export function shiftDate(iso: string, days: number): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = Date.parse(`${fromIso.slice(0, 10)}T00:00:00Z`);
  const b = Date.parse(`${toIso.slice(0, 10)}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}
