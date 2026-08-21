/**
 * The factory's production schedule.
 *
 * The floor runs 08:30 to 20:00, but that is not 11 working hours — the gaps
 * between some slots are breaks. There are **10 scheduled production hours**,
 * and output is recorded at the end of each one:
 *
 *   9:30 · 10:30 · 11:45 · 12:45 · 2:30 · 3:30 · 4:45 · 5:45 · 6:45 · 7:45
 *
 * Each slot therefore represents exactly one production hour, regardless of
 * how much wall-clock time it spans. The three longer gaps absorb the breaks:
 * 15 min mid-morning, 45 min at lunch, 15 min mid-afternoon (1h15 in total,
 * which is why 10 working hours stretch across 11h15 of clock time).
 *
 * Change this list and the whole app follows: entry times, targets, MD
 * calculations and the per-hour rate all derive from it.
 */

export type ProductionSlot = {
  /** Stable key — the slot's start time. Entries are attached to this. */
  key: string;
  label: string;
  /** When the production hour begins. */
  start: string;
  /** When it ends. This is the time the in-charge records output. */
  end: string;
  /** Production minutes this slot represents (breaks excluded). */
  workMinutes: number;
};

/** Entry times, in factory-local 24h form. */
export const ENTRY_TIMES = [
  "09:30",
  "10:30",
  "11:45",
  "12:45",
  "14:30",
  "15:30",
  "16:45",
  "17:45",
  "18:45",
  "19:45",
] as const;

export const DAY_START = "08:30";

/** One production hour per entry time; each slot ends when output is due. */
export const PRODUCTION_SLOTS: ProductionSlot[] = ENTRY_TIMES.map(
  (end, index) => {
    const start = index === 0 ? DAY_START : ENTRY_TIMES[index - 1];
    return {
      key: start,
      label: `Hour ${index + 1}`,
      start,
      end,
      workMinutes: 60,
    };
  },
);

/** How many production hours are in a full day. */
export const PRODUCTION_HOURS_PER_DAY = PRODUCTION_SLOTS.length;

/**
 * Split a day target across the production hours, remainder on the last ones
 * so the parts always add back up to the whole.
 */
export function splitDayTarget(
  dayTarget: number,
  slots = PRODUCTION_HOURS_PER_DAY,
): number[] {
  if (slots <= 0) return [];
  const total = Math.max(0, Math.round(dayTarget));
  const base = Math.floor(total / slots);
  const remainder = total - base * slots;
  return Array.from({ length: slots }, (_, i) =>
    i >= slots - remainder ? base + 1 : base,
  );
}

/** Day target implied by an hourly target. */
export function dayFromHourly(hourly: number): number {
  return Math.max(0, Math.round(hourly)) * PRODUCTION_HOURS_PER_DAY;
}

/** Hourly target implied by a day target (rounded to whole pieces). */
export function hourlyFromDay(day: number): number {
  return Math.round(Math.max(0, day) / PRODUCTION_HOURS_PER_DAY);
}
