import { toMinutes, toTimeString } from "./time.ts";
import type {
  DailyPlan,
  OrderAssignment,
  PlanSlot,
  ProductionEntry,
  ShiftSlot,
} from "@/lib/types";

export type SlotState = "filled" | "active" | "pending" | "upcoming";

export type Slot = {
  /** Stable key = slot start time, e.g. "08:30" */
  key: string;
  label: string;
  start: string;
  end: string;
  durationMin: number;
  target: number;
  /** null when the in-charge has not entered this slot yet */
  actual: number | null;
  rejected: number;
  remarks: string | null;
  state: SlotState;
  /** Planned output that should exist by "now", prorated inside a live slot */
  plannedToNow: number;
};

export type PerformanceStatus = "ahead" | "ontrack" | "behind" | "idle";

export type StageMetrics = {
  slots: Slot[];
  plannedTotal: number;
  actualTotal: number;
  rejectedTotal: number;
  /** How much should have been produced by now */
  plannedToNow: number;
  /** actualTotal - plannedToNow. Positive = gaining, negative = losing */
  variance: number;
  /** actualTotal / plannedTotal */
  achievement: number;
  /** actualTotal / plannedToNow - the live pace */
  pace: number;
  /** End-of-day forecast at the current run rate */
  projected: number;
  status: PerformanceStatus;
  workedMinutes: number;
  totalMinutes: number;
  remainingMinutes: number;
  ratePerHour: number;
  filledSlots: number;
  totalSlots: number;
  /** First slot still awaiting input - what the in-charge fills next */
  nextOpenSlot: Slot | null;
};

export type MoneyImpact = {
  revenue: number;
  cost: number;
  net: number;
  /** Value of the pieces gained/lost against plan */
  varianceValue: number;
};

const AHEAD_AT = 1.02;
const ONTRACK_AT = 0.95;

export const STATUS_LABEL: Record<PerformanceStatus, string> = {
  ahead: "Exceeding Target",
  ontrack: "On Track",
  behind: "Behind Target",
  idle: "Not Started",
};

export const PL_LABEL: Record<PerformanceStatus, string> = {
  ahead: "Profit",
  ontrack: "Break-even",
  behind: "Loss",
  idle: "No Data",
};

function statusFromPace(pace: number, plannedToNow: number): PerformanceStatus {
  if (plannedToNow <= 0) return "idle";
  if (pace >= AHEAD_AT) return "ahead";
  if (pace >= ONTRACK_AT) return "ontrack";
  return "behind";
}

/** Overlap in minutes between [start,end) and the elapsed part of the day. */
function elapsedInSlot(start: number, end: number, now: number): number {
  if (now <= start) return 0;
  if (now >= end) return end - start;
  return now - start;
}

/**
 * Build the ordered list of time buckets for an assignment.
 * Hourly  -> 60-minute buckets across the working window (last one may be short).
 * Shift   -> the configured shift template slots.
 */
export function buildSlotFrames(
  assignment: Pick<OrderAssignment, "method" | "work_start" | "work_end">,
  shiftSlots: ShiftSlot[] = [],
): Array<{ key: string; label: string; start: string; end: string }> {
  if (assignment.method === "shift") {
    return [...shiftSlots]
      .sort((a, b) => a.sort_order - b.sort_order || a.start_time.localeCompare(b.start_time))
      .map((s) => ({
        key: toTimeString(toMinutes(s.start_time)),
        label: s.label,
        start: toTimeString(toMinutes(s.start_time)),
        end: toTimeString(toMinutes(s.end_time)),
      }));
  }

  const start = toMinutes(assignment.work_start);
  const end = toMinutes(assignment.work_end);
  const frames: Array<{ key: string; label: string; start: string; end: string }> = [];

  for (let cursor = start; cursor < end; cursor += 60) {
    const slotEnd = Math.min(cursor + 60, end);
    if (slotEnd - cursor < 15) break; // ignore a sliver at the end of the day
    const from = toTimeString(cursor);
    const to = toTimeString(slotEnd);
    frames.push({ key: from, label: `${from} – ${to}`, start: from, end: to });
  }

  return frames;
}

/** Spread a day target evenly over slots, putting the remainder on the last ones. */
function distribute(total: number, count: number): number[] {
  if (count <= 0) return [];
  const base = Math.floor(total / count);
  const remainder = total - base * count;
  return Array.from({ length: count }, (_, i) =>
    i >= count - remainder ? base + 1 : base,
  );
}

export type BuildSlotsInput = {
  assignment: Pick<OrderAssignment, "method" | "work_start" | "work_end">;
  shiftSlots?: ShiftSlot[];
  plan?: DailyPlan | null;
  planSlots?: PlanSlot[];
  entries?: ProductionEntry[];
  nowMinutes: number;
};

export function buildSlots({
  assignment,
  shiftSlots = [],
  plan = null,
  planSlots = [],
  entries = [],
  nowMinutes,
}: BuildSlotsInput): Slot[] {
  const frames = buildSlotFrames(assignment, shiftSlots);
  const planByKey = new Map(planSlots.map((p) => [p.slot_key, p]));
  const entryByKey = new Map(entries.map((e) => [e.slot_key, e]));

  const hasExplicitPlan = frames.some((f) => planByKey.has(f.key));
  const fallback = plan?.per_slot_qty
    ? frames.map(() => plan.per_slot_qty as number)
    : distribute(plan?.target_qty ?? 0, frames.length);

  return frames.map((frame, index) => {
    const startMin = toMinutes(frame.start);
    const endMin = toMinutes(frame.end);
    const durationMin = Math.max(1, endMin - startMin);

    const target = hasExplicitPlan
      ? (planByKey.get(frame.key)?.target_qty ?? 0)
      : (fallback[index] ?? 0);

    const entry = entryByKey.get(frame.key);
    const actual = entry ? entry.qty : null;

    let state: SlotState;
    if (entry) state = "filled";
    else if (nowMinutes >= endMin) state = "pending";
    else if (nowMinutes >= startMin) state = "active";
    else state = "upcoming";

    const elapsed = elapsedInSlot(startMin, endMin, nowMinutes);

    return {
      key: frame.key,
      label: frame.label,
      start: frame.start,
      end: frame.end,
      durationMin,
      target,
      actual,
      rejected: entry?.rejected_qty ?? 0,
      remarks: entry?.remarks ?? null,
      state,
      plannedToNow: Math.round((target * elapsed) / durationMin),
    };
  });
}

export function computeMetrics(slots: Slot[], nowMinutes: number): StageMetrics {
  let plannedTotal = 0;
  let actualTotal = 0;
  let rejectedTotal = 0;
  let plannedToNow = 0;
  let workedMinutes = 0;
  let totalMinutes = 0;
  let filledSlots = 0;

  for (const slot of slots) {
    plannedTotal += slot.target;
    actualTotal += slot.actual ?? 0;
    rejectedTotal += slot.rejected;
    plannedToNow += slot.plannedToNow;
    totalMinutes += slot.durationMin;
    workedMinutes += elapsedInSlot(
      toMinutes(slot.start),
      toMinutes(slot.end),
      nowMinutes,
    );
    if (slot.state === "filled") filledSlots += 1;
  }

  const remainingMinutes = Math.max(0, totalMinutes - workedMinutes);
  const ratePerMinute = workedMinutes > 0 ? actualTotal / workedMinutes : 0;
  const pace = plannedToNow > 0 ? actualTotal / plannedToNow : 0;

  return {
    slots,
    plannedTotal,
    actualTotal,
    rejectedTotal,
    plannedToNow,
    variance: actualTotal - plannedToNow,
    achievement: plannedTotal > 0 ? actualTotal / plannedTotal : 0,
    pace,
    projected: Math.round(actualTotal + ratePerMinute * remainingMinutes),
    status: statusFromPace(pace, plannedToNow),
    workedMinutes,
    totalMinutes,
    remainingMinutes,
    ratePerHour: Math.round(ratePerMinute * 60),
    filledSlots,
    totalSlots: slots.length,
    nextOpenSlot: slots.find((s) => s.state !== "filled" && s.state !== "upcoming")
      ?? slots.find((s) => s.state !== "filled")
      ?? null,
  };
}

/** Merge several lines/assignments into one stage-level view. */
export function aggregateMetrics(list: StageMetrics[]): StageMetrics {
  const empty: StageMetrics = {
    slots: [],
    plannedTotal: 0,
    actualTotal: 0,
    rejectedTotal: 0,
    plannedToNow: 0,
    variance: 0,
    achievement: 0,
    pace: 0,
    projected: 0,
    status: "idle",
    workedMinutes: 0,
    totalMinutes: 0,
    remainingMinutes: 0,
    ratePerHour: 0,
    filledSlots: 0,
    totalSlots: 0,
    nextOpenSlot: null,
  };

  if (list.length === 0) return empty;

  const sum = list.reduce<StageMetrics>((acc, m) => {
    acc.plannedTotal += m.plannedTotal;
    acc.actualTotal += m.actualTotal;
    acc.rejectedTotal += m.rejectedTotal;
    acc.plannedToNow += m.plannedToNow;
    acc.projected += m.projected;
    acc.workedMinutes += m.workedMinutes;
    acc.totalMinutes += m.totalMinutes;
    acc.remainingMinutes += m.remainingMinutes;
    acc.filledSlots += m.filledSlots;
    acc.totalSlots += m.totalSlots;
    return acc;
  }, { ...empty });

  sum.variance = sum.actualTotal - sum.plannedToNow;
  sum.achievement = sum.plannedTotal > 0 ? sum.actualTotal / sum.plannedTotal : 0;
  sum.pace = sum.plannedToNow > 0 ? sum.actualTotal / sum.plannedToNow : 0;
  sum.status = statusFromPace(sum.pace, sum.plannedToNow);
  sum.ratePerHour =
    sum.workedMinutes > 0 ? Math.round((sum.actualTotal / sum.workedMinutes) * 60) : 0;

  return sum;
}

/**
 * Combine each line's slots into a single day timeline so the MD sees one
 * planned-vs-actual curve for the whole stage.
 */
export type TimelinePoint = {
  key: string;
  label: string;
  start: string;
  end: string;
  target: number;
  actual: number | null;
  cumulativeTarget: number;
  cumulativeActual: number | null;
};

export function buildTimeline(metricsList: StageMetrics[]): TimelinePoint[] {
  const merged = new Map<string, { label: string; start: string; end: string; target: number; actual: number | null }>();

  for (const metrics of metricsList) {
    for (const slot of metrics.slots) {
      const existing = merged.get(slot.key);
      if (existing) {
        existing.target += slot.target;
        if (slot.actual !== null) existing.actual = (existing.actual ?? 0) + slot.actual;
      } else {
        merged.set(slot.key, {
          label: slot.label,
          start: slot.start,
          end: slot.end,
          target: slot.target,
          actual: slot.actual,
        });
      }
    }
  }

  const ordered = [...merged.entries()].sort(
    (a, b) => toMinutes(a[1].start) - toMinutes(b[1].start),
  );

  let cumulativeTarget = 0;
  let cumulativeActual = 0;
  let stoppedReporting = false;

  return ordered.map(([key, value]) => {
    cumulativeTarget += value.target;
    if (value.actual === null) {
      stoppedReporting = true;
    } else {
      cumulativeActual += value.actual;
    }
    return {
      key,
      label: value.label,
      start: value.start,
      end: value.end,
      target: value.target,
      actual: value.actual,
      cumulativeTarget,
      cumulativeActual: stoppedReporting && value.actual === null ? null : cumulativeActual,
    };
  });
}

export function computeMoney(
  metrics: StageMetrics,
  ratePerPiece: number | null | undefined,
  hourlyCost: number | null | undefined,
): MoneyImpact | null {
  if (!ratePerPiece || ratePerPiece <= 0) return null;

  const revenue = metrics.actualTotal * ratePerPiece;
  const cost = hourlyCost && hourlyCost > 0 ? (metrics.workedMinutes / 60) * hourlyCost : 0;

  return {
    revenue,
    cost,
    net: revenue - cost,
    varianceValue: metrics.variance * ratePerPiece,
  };
}

export function percent(value: number, digits = 0): string {
  if (!Number.isFinite(value)) return "0%";
  return `${(value * 100).toFixed(digits)}%`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-IN").format(Math.round(value));
}

export function formatSigned(value: number): string {
  const rounded = Math.round(value);
  return `${rounded > 0 ? "+" : rounded < 0 ? "−" : ""}${formatNumber(Math.abs(rounded))}`;
}

export function formatMoney(value: number): string {
  const currency = process.env.NEXT_PUBLIC_CURRENCY?.trim() || "INR";
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return formatNumber(value);
  }
}
