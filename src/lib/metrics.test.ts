import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  aggregateMetrics,
  buildSlotFrames,
  buildSlots,
  buildTimeline,
  computeMetrics,
  computeMoney,
} from "./metrics.ts";

const HOURLY = { method: "hourly" as const, work_start: "08:30", work_end: "20:00" };

const SHIFT_SLOTS = [
  { id: "1", template_id: "t", label: "Shift 1", start_time: "08:30", end_time: "10:30", sort_order: 0 },
  { id: "2", template_id: "t", label: "Shift 2", start_time: "10:40", end_time: "12:30", sort_order: 1 },
  { id: "3", template_id: "t", label: "Shift 3", start_time: "13:20", end_time: "15:00", sort_order: 2 },
  { id: "4", template_id: "t", label: "Shift 4", start_time: "15:10", end_time: "17:30", sort_order: 3 },
  { id: "5", template_id: "t", label: "Shift 5", start_time: "17:40", end_time: "20:00", sort_order: 4 },
];

const plan = (target: number) =>
  ({
    id: "p",
    assignment_id: "a",
    plan_date: "2026-08-21",
    target_qty: target,
    per_slot_qty: null,
    notes: null,
    created_by: null,
    created_at: "",
    updated_at: "",
  }) as const;

const entry = (slotKey: string, qty: number) =>
  ({
    id: slotKey,
    assignment_id: "a",
    entry_date: "2026-08-21",
    slot_key: slotKey,
    label: slotKey,
    start_time: slotKey,
    end_time: slotKey,
    qty,
    rejected_qty: 0,
    remarks: null,
    entered_by: null,
    created_at: "",
    updated_at: "",
  }) as const;

const at = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

describe("buildSlotFrames", () => {
  it("makes hourly buckets across the working window", () => {
    const frames = buildSlotFrames(HOURLY);
    // 08:30 -> 20:00 is 11.5h: eleven full hours plus a 30-minute tail.
    assert.equal(frames.length, 12);
    assert.equal(frames[0].start, "08:30");
    assert.equal(frames[0].end, "09:30");
    assert.equal(frames.at(-1)?.start, "19:30");
    assert.equal(frames.at(-1)?.end, "20:00");
  });

  it("drops a trailing sliver shorter than 15 minutes", () => {
    // 18:30 -> 18:35 is only 5 minutes, so that bucket is not created.
    const frames = buildSlotFrames({ ...HOURLY, work_end: "18:35" });
    assert.equal(frames.at(-1)?.start, "17:30");
    assert.equal(frames.at(-1)?.end, "18:30");
  });

  it("uses the configured shifts, in order, when shift-based", () => {
    const frames = buildSlotFrames({ ...HOURLY, method: "shift" }, SHIFT_SLOTS);
    assert.equal(frames.length, 5);
    assert.deepEqual(
      frames.map((f) => `${f.start}-${f.end}`),
      ["08:30-10:30", "10:40-12:30", "13:20-15:00", "15:10-17:30", "17:40-20:00"],
    );
    // The key is the start time, so entries survive a label change.
    assert.equal(frames[2].key, "13:20");
  });
});

describe("buildSlots", () => {
  it("spreads the day target evenly, remainder on the last slots", () => {
    const slots = buildSlots({
      assignment: { ...HOURLY, method: "shift" },
      shiftSlots: SHIFT_SLOTS,
      plan: plan(1002),
      nowMinutes: at("08:30"),
    });
    assert.deepEqual(slots.map((s) => s.target), [200, 200, 200, 201, 201]);
    assert.equal(slots.reduce((n, s) => n + s.target, 0), 1002);
  });

  it("marks slot state from the clock and from what was entered", () => {
    const slots = buildSlots({
      assignment: { ...HOURLY, method: "shift" },
      shiftSlots: SHIFT_SLOTS,
      plan: plan(1000),
      entries: [entry("08:30", 210)],
      nowMinutes: at("11:30"), // inside shift 2
    });
    assert.equal(slots[0].state, "filled");
    assert.equal(slots[1].state, "active");
    assert.equal(slots[2].state, "upcoming");
  });

  it("flags an elapsed slot with no entry as pending", () => {
    const slots = buildSlots({
      assignment: { ...HOURLY, method: "shift" },
      shiftSlots: SHIFT_SLOTS,
      plan: plan(1000),
      nowMinutes: at("11:30"),
    });
    assert.equal(slots[0].state, "pending");
  });

  it("prorates the plan inside the slot that is running now", () => {
    const slots = buildSlots({
      assignment: { ...HOURLY, method: "shift" },
      shiftSlots: SHIFT_SLOTS,
      plan: plan(1000),
      nowMinutes: at("09:30"), // 60 of shift 1's 120 minutes gone
    });
    assert.equal(slots[0].target, 200);
    assert.equal(slots[0].plannedToNow, 100);
  });
});

describe("computeMetrics", () => {
  const build = (nowMinutes: number, entries: ReturnType<typeof entry>[]) =>
    computeMetrics(
      buildSlots({
        assignment: { ...HOURLY, method: "shift" },
        shiftSlots: SHIFT_SLOTS,
        plan: plan(1000),
        entries,
        nowMinutes,
      }),
      nowMinutes,
    );

  it("reports profit when output is ahead of the plan-to-date", () => {
    const m = build(at("12:30"), [entry("08:30", 220), entry("10:40", 200)]);
    assert.equal(m.plannedTotal, 1000);
    assert.equal(m.actualTotal, 420);
    assert.equal(m.plannedToNow, 400); // shifts 1 and 2 fully elapsed
    assert.equal(m.variance, 20);
    assert.equal(m.status, "ahead");
  });

  it("reports loss when output falls below 95% of the plan-to-date", () => {
    const m = build(at("12:30"), [entry("08:30", 180), entry("10:40", 170)]);
    assert.equal(m.variance, -50);
    assert.ok(m.pace < 0.95);
    assert.equal(m.status, "behind");
  });

  it("treats a small shortfall as on track", () => {
    const m = build(at("12:30"), [entry("08:30", 195), entry("10:40", 195)]);
    assert.equal(m.status, "ontrack");
  });

  it("is idle before the day starts", () => {
    const m = build(at("07:00"), []);
    assert.equal(m.plannedToNow, 0);
    assert.equal(m.status, "idle");
    assert.equal(m.achievement, 0);
  });

  it("forecasts the close from the rate achieved so far", () => {
    // Shift minutes: 120 + 110 + 100 + 140 + 140 = 610.
    // At 12:30 shifts 1 and 2 are done, so 230 minutes are worked and 380 remain.
    const m = build(at("12:30"), [entry("08:30", 220), entry("10:40", 200)]);
    assert.equal(m.workedMinutes, 230);
    assert.equal(m.totalMinutes, 610);
    assert.equal(m.remainingMinutes, 380);
    // 420 pieces in 230 min = 1.826/min -> 420 + 694 = 1114 by close.
    assert.equal(m.projected, 1114);
    assert.equal(m.ratePerHour, 110);
  });

  it("points at the first slot still awaiting input", () => {
    const m = build(at("13:40"), [entry("08:30", 200)]);
    assert.equal(m.nextOpenSlot?.key, "10:40");
    assert.equal(m.nextOpenSlot?.state, "pending");
  });

  it("counts every slot as elapsed once the day is over", () => {
    const m = build(24 * 60, [entry("08:30", 200)]);
    assert.equal(m.plannedToNow, 1000);
    assert.equal(m.remainingMinutes, 0);
  });
});

describe("aggregateMetrics", () => {
  it("sums lines and recomputes the shared status", () => {
    const mk = (actual: number) =>
      computeMetrics(
        buildSlots({
          assignment: { ...HOURLY, method: "shift" },
          shiftSlots: SHIFT_SLOTS,
          plan: plan(1000),
          entries: [entry("08:30", actual)],
          nowMinutes: at("10:30"),
        }),
        at("10:30"),
      );

    const total = aggregateMetrics([mk(300), mk(100)]);
    assert.equal(total.plannedTotal, 2000);
    assert.equal(total.actualTotal, 400);
    assert.equal(total.plannedToNow, 400);
    assert.equal(total.status, "ontrack");
  });

  it("returns a zeroed, idle result for no lines", () => {
    const total = aggregateMetrics([]);
    assert.equal(total.status, "idle");
    assert.equal(total.plannedTotal, 0);
  });
});

describe("buildTimeline", () => {
  it("merges lines slot by slot and accumulates the running totals", () => {
    const line = (actual: number) =>
      computeMetrics(
        buildSlots({
          assignment: { ...HOURLY, method: "shift" },
          shiftSlots: SHIFT_SLOTS,
          plan: plan(1000),
          entries: [entry("08:30", actual), entry("10:40", actual)],
          nowMinutes: at("12:30"),
        }),
        at("12:30"),
      );

    const timeline = buildTimeline([line(200), line(150)]);
    assert.equal(timeline.length, 5);
    assert.equal(timeline[0].target, 400);
    assert.equal(timeline[0].actual, 350);
    assert.equal(timeline[1].cumulativeActual, 700);
    assert.equal(timeline[1].cumulativeTarget, 800);
    // Nothing entered yet for shift 3 - the actual line must stop, not drop to 0.
    assert.equal(timeline[2].actual, null);
    assert.equal(timeline[2].cumulativeActual, null);
  });
});

describe("computeMoney", () => {
  const m = computeMetrics(
    buildSlots({
      assignment: { ...HOURLY, method: "shift" },
      shiftSlots: SHIFT_SLOTS,
      plan: plan(1000),
      entries: [entry("08:30", 220), entry("10:40", 200)],
      nowMinutes: at("12:30"),
    }),
    at("12:30"),
  );

  it("values output and the gap against plan", () => {
    const money = computeMoney(m, 145, 1800);
    assert.ok(money);
    assert.equal(money.revenue, 420 * 145);
    assert.equal(money.cost, (230 / 60) * 1800); // 6900
    assert.equal(money.net, 420 * 145 - 6900);
    assert.equal(money.varianceValue, 20 * 145);
  });

  it("stays null when no rate per piece is set", () => {
    assert.equal(computeMoney(m, null, 1800), null);
  });
});
