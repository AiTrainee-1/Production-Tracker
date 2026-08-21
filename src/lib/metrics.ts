import {
  PRODUCTION_SLOTS,
  splitDayTarget,
  type ProductionSlot,
} from "./schedule.ts";
import { toMinutes } from "./time.ts";
import type { OrderAssignment, ProductionEntry, ShiftSlot } from "@/lib/types";

/**
 * A slot is a one-shot capture point. Output is recorded once, at the slot's
 * scheduled entry time, and is final afterwards.
 *  - `upcoming` — the entry time has not arrived yet
 *  - `open`     — the entry time has passed and nothing is recorded
 *  - `filled`   — recorded and final
 */
export type SlotState = "filled" | "open" | "upcoming";

export type Slot = {
  /** Stable key = slot start time */
  key: string;
  label: string;
  start: string;
  /** The scheduled entry time. */
  end: string;
  /** Wall-clock span, used to prorate progress inside a running slot. */
  durationMin: number;
  /** Production minutes this slot represents, breaks excluded. */
  workMinutes: number;
  target: number;
  actual: number | null;
  rejected: number;
  remarks: string | null;
  state: SlotState;
  /** Open well past its entry time. */
  overdue: boolean;
  /** This slot's entry is made the next morning, not at its own end time. */
  carriesToNextDay: boolean;
  /** Planned output that should exist by "now", prorated inside a live slot. */
  plannedToNow: number;
};

export type PerformanceStatus = "ahead" | "ontrack" | "behind" | "idle";

export type StageMetrics = {
  slots: Slot[];
  plannedTotal: number;
  actualTotal: number;
  rejectedTotal: number;
  plannedToNow: number;
  variance: number;
  achievement: number;
  pace: number;
  projected: number;
  status: PerformanceStatus;
  /** Production minutes worked so far, breaks excluded. */
  workedMinutes: number;
  /** Production minutes in a full day. */
  totalMinutes: number;
  remainingMinutes: number;
  ratePerHour: number;
  filledSlots: number;
  totalSlots: number;
  /** The slot the in-charge should be filling now, if any. */
  openSlot: Slot | null;
  /** The next slot that has not opened yet. */
  nextSlot: Slot | null;
};

export type MoneyImpact = {
  revenue: number;
  cost: number;
  net: number;
  varianceValue: number;
};

const AHEAD_AT = 1.02;
const ONTRACK_AT = 0.95;
/** Minutes past the entry time before a missing entry is called out. */
const OVERDUE_AFTER = 20;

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
 * The ordered capture points for an assignment.
 * Hourly -> the factory's ten scheduled production hours.
 * Shift  -> the configured shift template.
 */
export function buildSlotFrames(
  assignment: Pick<OrderAssignment, "method">,
  shiftSlots: ShiftSlot[] = [],
): ProductionSlot[] {
  if (assignment.method === "shift") {
    return [...shiftSlots]
      .sort(
        (a, b) =>
          a.sort_order - b.sort_order || a.start_time.localeCompare(b.start_time),
      )
      .map((s) => {
        const start = s.start_time.slice(0, 5);
        const end = s.end_time.slice(0, 5);
        return {
          key: start,
          label: s.label,
          start,
          end,
          // A shift carries no break model, so clock span is work span.
          workMinutes: Math.max(1, toMinutes(end) - toMinutes(start)),
          // Shift entries are made at the end of their own shift.
          carriesToNextDay: false,
        };
      });
  }

  return PRODUCTION_SLOTS;
}

export type AssignmentTargets = {
  /** Pieces per production hour. Wins when set. */
  hourly_target?: number | null;
  /** Pieces per full day, split evenly when no hourly target is set. */
  daily_target?: number | null;
};

export type BuildSlotsInput = {
  assignment: Pick<OrderAssignment, "method"> & AssignmentTargets;
  shiftSlots?: ShiftSlot[];
  entries?: ProductionEntry[];
  nowMinutes: number;
  /**
   * Whether the day being built is today. On a past day the carry-forward
   * slot is already enterable, because its "next morning" has arrived.
   */
  isToday?: boolean;
};

export function buildSlots({
  assignment,
  shiftSlots = [],
  entries = [],
  nowMinutes,
  isToday = true,
}: BuildSlotsInput): Slot[] {
  const frames = buildSlotFrames(assignment, shiftSlots);
  const entryByKey = new Map(entries.map((e) => [e.slot_key, e]));

  const hourly = assignment.hourly_target ?? null;
  const spread =
    hourly && hourly > 0
      ? frames.map(() => hourly)
      : splitDayTarget(assignment.daily_target ?? 0, frames.length);

  return frames.map((frame, index) => {
    const startMin = toMinutes(frame.start);
    const endMin = toMinutes(frame.end);
    const durationMin = Math.max(1, endMin - startMin);
    const target = spread[index] ?? 0;

    const entry = entryByKey.get(frame.key);
    const elapsed = elapsedInSlot(startMin, endMin, nowMinutes);

    // Entry opens once the scheduled time is reached — except for the last
    // slot of the day, which is recorded the following morning.
    const reached =
      nowMinutes >= endMin && !(frame.carriesToNextDay && isToday);
    const state: SlotState = entry ? "filled" : reached ? "open" : "upcoming";

    return {
      key: frame.key,
      label: frame.label,
      start: frame.start,
      end: frame.end,
      durationMin,
      workMinutes: frame.workMinutes,
      target,
      actual: entry ? entry.qty : null,
      rejected: entry?.rejected_qty ?? 0,
      remarks: entry?.remarks ?? null,
      state,
      carriesToNextDay: frame.carriesToNextDay,
      overdue:
        state === "open" &&
        !frame.carriesToNextDay &&
        nowMinutes >= endMin + OVERDUE_AFTER,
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
    totalMinutes += slot.workMinutes;

    // Count production minutes, not clock minutes, so pieces/hour is real.
    const elapsed = elapsedInSlot(
      toMinutes(slot.start),
      toMinutes(slot.end),
      nowMinutes,
    );
    workedMinutes += (slot.workMinutes * elapsed) / slot.durationMin;

    if (slot.state === "filled") filledSlots += 1;
  }

  workedMinutes = Math.round(workedMinutes);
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
    openSlot: slots.find((s) => s.state === "open") ?? null,
    nextSlot: slots.find((s) => s.state === "upcoming") ?? null,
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
    openSlot: null,
    nextSlot: null,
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

/** One planned-vs-actual curve for a whole stage. */
export function buildTimeline(metricsList: StageMetrics[]): TimelinePoint[] {
  const merged = new Map<
    string,
    { label: string; start: string; end: string; target: number; actual: number | null }
  >();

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
