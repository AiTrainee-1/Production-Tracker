/**
 * The factory's production schedule.
 *
 * Output is recorded at ten fixed times each day:
 *
 *   9:30 · 10:30 · 11:45 · 12:45 · 2:30 · 3:30 · 4:45 · 5:45 · 7:00 · 7:45
 *
 * Each slot counts as one production hour regardless of how much clock time
 * it spans — the longer gaps absorb the breaks.
 *
 * **The last entry of the day is made the next morning.** The in-charge is
 * off the floor by the time 7:45 PM comes around, so that slot's entry window
 * opens on the following working day instead. The effect at the boundaries is
 * exactly what the floor described: the first day takes only nine entries,
 * every day after that takes ten (yesterday's last one, then nine of today's),
 * and the final day's last entry is made the morning after.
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
  /** True for the final slot: its entry window opens the next morning. */
  carriesToNextDay: boolean;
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
  "19:00",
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
      carriesToNextDay: index === ENTRY_TIMES.length - 1,
    };
  },
);

export const PRODUCTION_HOURS_PER_DAY = PRODUCTION_SLOTS.length;

/** The slot whose entry is made the following morning. */
export const CARRY_FORWARD_SLOT =
  PRODUCTION_SLOTS.find((s) => s.carriesToNextDay) ?? null;

/** How many entries the in-charge actually makes on a normal day. */
export const ENTRIES_PER_DAY = PRODUCTION_HOURS_PER_DAY;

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
