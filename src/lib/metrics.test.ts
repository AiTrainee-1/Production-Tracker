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
import {
  CARRY_FORWARD_SLOT,
  ENTRY_TIMES,
  PRODUCTION_HOURS_PER_DAY,
} from "./schedule.ts";

const HOURLY = { method: "hourly" as const };

const SHIFT = { method: "shift" as const };
const SHIFT_SLOTS = [
  { id: "1", template_id: "t", label: "Shift 1", start_time: "08:30", end_time: "10:30", sort_order: 0 },
  { id: "2", template_id: "t", label: "Shift 2", start_time: "10:40", end_time: "12:30", sort_order: 1 },
  { id: "3", template_id: "t", label: "Shift 3", start_time: "13:20", end_time: "15:00", sort_order: 2 },
];

const entry = (slotKey: string, qty: number, rejected = 0) =>
  ({
    id: slotKey,
    assignment_id: "a",
    entry_date: "2026-08-21",
    slot_key: slotKey,
    label: slotKey,
    start_time: slotKey,
    end_time: slotKey,
    qty,
    rejected_qty: rejected,
    remarks: null,
    entered_by: null,
    created_at: "",
    updated_at: "",
  }) as const;

const at = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** Hourly assignment with an admin-set hour target. */
const hourly = (hourlyTarget: number | null, dailyTarget: number | null = null) => ({
  ...HOURLY,
  hourly_target: hourlyTarget,
  daily_target: dailyTarget,
});

describe("production schedule", () => {
  it("has ten production hours ending at the scheduled entry times", () => {
    const frames = buildSlotFrames(HOURLY);
    assert.equal(frames.length, 10);
    assert.equal(PRODUCTION_HOURS_PER_DAY, 10);
    assert.deepEqual(frames.map((f) => f.end), [...ENTRY_TIMES]);
  });

  it("starts at 08:30 and chains each slot to the next", () => {
    const frames = buildSlotFrames(HOURLY);
    assert.equal(frames[0].start, "08:30");
    assert.equal(frames[0].end, "09:30");
    for (let i = 1; i < frames.length; i += 1) {
      assert.equal(frames[i].start, frames[i - 1].end);
    }
    assert.equal(frames.at(-1)?.end, "19:45");
  });

  it("counts one production hour per slot regardless of clock span", () => {
    const frames = buildSlotFrames(HOURLY);
    // Ten working hours across 08:30-19:45, so 1h15 of that is break time.
    assert.equal(frames.reduce((n, f) => n + f.workMinutes, 0), 600);
    const lunch = frames.find((f) => f.start === "12:45");
    assert.equal(lunch?.end, "14:30"); // 105 clock minutes...
    assert.equal(lunch?.workMinutes, 60); // ...but still one production hour
  });

  it("records the evening entry at 7:00 PM, not 6:45", () => {
    assert.ok(ENTRY_TIMES.includes("19:00"));
    assert.ok(!(ENTRY_TIMES as readonly string[]).includes("18:45"));
  });

  it("keys slots by start time, so existing entries stay attached", () => {
    const frames = buildSlotFrames(HOURLY);
    assert.equal(frames[0].key, "08:30");
    assert.equal(frames[1].key, "09:30");
  });
});

describe("targets come from the admin assignment", () => {
  it("applies the hour target to every slot", () => {
    const slots = buildSlots({ assignment: hourly(80), nowMinutes: at("08:30") });
    assert.deepEqual(slots.map((s) => s.target), Array(10).fill(80));
    assert.equal(slots.reduce((n, s) => n + s.target, 0), 800);
  });

  it("splits a day target when no hour target is set", () => {
    const slots = buildSlots({ assignment: hourly(null, 805), nowMinutes: at("08:30") });
    assert.equal(slots.reduce((n, s) => n + s.target, 0), 805);
    assert.deepEqual(slots.map((s) => s.target), [80, 80, 80, 80, 80, 81, 81, 81, 81, 81]);
  });

  it("prefers the hour target when both are present", () => {
    const slots = buildSlots({ assignment: hourly(50, 9999), nowMinutes: at("08:30") });
    assert.deepEqual(slots.map((s) => s.target), Array(10).fill(50));
  });

  it("leaves every target at zero when the admin has set nothing", () => {
    const slots = buildSlots({ assignment: hourly(null, null), nowMinutes: at("12:00") });
    assert.equal(computeMetrics(slots, at("12:00")).plannedTotal, 0);
    assert.equal(computeMetrics(slots, at("12:00")).status, "idle");
  });
});

describe("entry windows", () => {
  it("keeps a slot closed until its scheduled entry time", () => {
    const slots = buildSlots({ assignment: hourly(80), nowMinutes: at("09:29") });
    assert.equal(slots[0].state, "upcoming");
  });

  it("opens the slot exactly at the entry time", () => {
    const slots = buildSlots({ assignment: hourly(80), nowMinutes: at("09:30") });
    assert.equal(slots[0].state, "open");
    assert.equal(slots[1].state, "upcoming");
  });

  it("marks a recorded slot final and moves on", () => {
    const slots = buildSlots({
      assignment: hourly(80),
      entries: [entry("08:30", 82)],
      nowMinutes: at("10:30"),
    });
    assert.equal(slots[0].state, "filled");
    assert.equal(slots[0].actual, 82);
    assert.equal(slots[1].state, "open");
  });

  it("flags an entry left unrecorded well past its time", () => {
    const soon = buildSlots({ assignment: hourly(80), nowMinutes: at("09:35") });
    assert.equal(soon[0].overdue, false);
    const late = buildSlots({ assignment: hourly(80), nowMinutes: at("10:05") });
    assert.equal(late[0].overdue, true);
  });

  it("exposes exactly one open slot and the next upcoming one", () => {
    const m = computeMetrics(
      buildSlots({
        assignment: hourly(80),
        entries: [entry("08:30", 80)],
        nowMinutes: at("10:35"),
      }),
      at("10:35"),
    );
    // Keys are start times: the open slot runs 09:30-10:30, the next 10:30-11:45.
    assert.equal(m.openSlot?.key, "09:30");
    assert.equal(m.openSlot?.end, "10:30");
    assert.equal(m.nextSlot?.key, "10:30");
    assert.equal(m.nextSlot?.end, "11:45");
  });

  it("has no open slot before the first entry time", () => {
    const m = computeMetrics(
      buildSlots({ assignment: hourly(80), nowMinutes: at("09:00") }),
      at("09:00"),
    );
    assert.equal(m.openSlot, null);
    assert.equal(m.nextSlot?.key, "08:30");
  });
});


describe("the last entry of the day is made the next morning", () => {
  it("marks only the final slot as carrying forward", () => {
    const frames = buildSlotFrames(HOURLY);
    assert.equal(frames.filter((f) => f.carriesToNextDay).length, 1);
    assert.equal(frames.at(-1)?.carriesToNextDay, true);
    assert.equal(CARRY_FORWARD_SLOT?.end, "19:45");
  });

  it("never opens the final slot on the day itself", () => {
    // Even at midnight the last slot stays shut while the day is "today".
    for (const t of ["19:45", "20:30", "23:59"]) {
      const slots = buildSlots({
        assignment: hourly(80),
        nowMinutes: at(t),
        isToday: true,
      });
      assert.equal(slots.at(-1)?.state, "upcoming", `should still be shut at ${t}`);
    }
  });

  it("opens the final slot once that day is in the past", () => {
    const slots = buildSlots({
      assignment: hourly(80),
      nowMinutes: 24 * 60,
      isToday: false,
    });
    assert.equal(slots.at(-1)?.state, "open");
  });

  it("never calls the carried slot overdue", () => {
    const slots = buildSlots({
      assignment: hourly(80),
      nowMinutes: 24 * 60,
      isToday: false,
    });
    assert.equal(slots.at(-1)?.overdue, false);
  });

  it("leaves nine entries available on a day of its own", () => {
    // End of the working day, nothing recorded: nine can be filled now, the
    // tenth waits for the morning. That is the "first day" rule.
    const slots = buildSlots({
      assignment: hourly(80),
      nowMinutes: at("19:50"),
      isToday: true,
    });
    assert.equal(slots.filter((s) => s.state === "open").length, 9);
    assert.equal(slots.filter((s) => s.state === "upcoming").length, 1);
  });

  it("still counts the carried hour in the day's target and plan-to-date", () => {
    // The output happened; only the paperwork moves. The MD's figures must
    // not shrink just because the entry is made tomorrow.
    const m = computeMetrics(
      buildSlots({ assignment: hourly(80), nowMinutes: at("19:50"), isToday: true }),
      at("19:50"),
    );
    assert.equal(m.plannedTotal, 800);
    assert.equal(m.plannedToNow, 800);
    assert.equal(m.totalSlots, 10);
  });

  it("does not carry forward for shift-based assignments", () => {
    const frames = buildSlotFrames({ method: "shift" as const }, SHIFT_SLOTS);
    assert.ok(frames.every((f) => !f.carriesToNextDay));
  });
});

describe("computeMetrics", () => {
  const build = (nowMinutes: number, entries: ReturnType<typeof entry>[]) =>
    computeMetrics(
      buildSlots({ assignment: hourly(80), entries, nowMinutes }),
      nowMinutes,
    );

  it("reports profit when output is ahead of the plan-to-date", () => {
    const m = build(at("10:30"), [entry("08:30", 90), entry("09:30", 90)]);
    assert.equal(m.plannedTotal, 800);
    assert.equal(m.actualTotal, 180);
    assert.equal(m.plannedToNow, 160);
    assert.equal(m.variance, 20);
    assert.equal(m.status, "ahead");
  });

  it("reports loss below 95% of the plan-to-date", () => {
    const m = build(at("10:30"), [entry("08:30", 70), entry("09:30", 70)]);
    assert.equal(m.variance, -20);
    assert.equal(m.status, "behind");
  });

  it("treats a small shortfall as on track", () => {
    const m = build(at("10:30"), [entry("08:30", 78), entry("09:30", 78)]);
    assert.equal(m.status, "ontrack");
  });

  it("is idle before the day starts", () => {
    const m = build(at("07:00"), []);
    assert.equal(m.plannedToNow, 0);
    assert.equal(m.status, "idle");
  });

  it("measures rate against production hours, not clock hours", () => {
    // 12:45 -> 14:30 is 105 clock minutes but only one production hour, so by
    // 14:30 exactly five production hours have been worked.
    const m = build(at("14:30"), [
      entry("08:30", 80), entry("09:30", 80), entry("10:30", 80),
      entry("11:45", 80), entry("12:45", 80),
    ]);
    assert.equal(m.workedMinutes, 300);
    assert.equal(m.totalMinutes, 600);
    assert.equal(m.ratePerHour, 80);
    assert.equal(m.projected, 800);
  });

  it("counts the whole day once it is over", () => {
    const m = build(24 * 60, [entry("08:30", 80)]);
    assert.equal(m.plannedToNow, 800);
    assert.equal(m.remainingMinutes, 0);
    assert.equal(m.filledSlots, 1);
  });

  it("totals rejected pieces separately from output", () => {
    const m = build(at("10:30"), [entry("08:30", 80, 3), entry("09:30", 80, 2)]);
    assert.equal(m.actualTotal, 160);
    assert.equal(m.rejectedTotal, 5);
  });
});

describe("shift-based assignments", () => {
  const shift = { ...SHIFT, hourly_target: 100, daily_target: null };

  it("uses the configured shifts and their real durations", () => {
    const frames = buildSlotFrames(shift, SHIFT_SLOTS);
    assert.equal(frames.length, 3);
    assert.equal(frames[0].workMinutes, 120);
    assert.equal(frames[1].workMinutes, 110);
  });

  it("opens each shift at its end time", () => {
    const slots = buildSlots({
      assignment: shift,
      shiftSlots: SHIFT_SLOTS,
      nowMinutes: at("10:30"),
    });
    assert.equal(slots[0].state, "open");
    assert.equal(slots[1].state, "upcoming");
  });
});

describe("aggregateMetrics", () => {
  it("sums lines and recomputes the shared status", () => {
    const mk = (actual: number) =>
      computeMetrics(
        buildSlots({
          assignment: hourly(80),
          entries: [entry("08:30", actual)],
          nowMinutes: at("09:30"),
        }),
        at("09:30"),
      );

    const total = aggregateMetrics([mk(100), mk(60)]);
    assert.equal(total.plannedTotal, 1600);
    assert.equal(total.actualTotal, 160);
    assert.equal(total.plannedToNow, 160);
    assert.equal(total.status, "ontrack");
  });

  it("returns a zeroed, idle result for no lines", () => {
    const total = aggregateMetrics([]);
    assert.equal(total.status, "idle");
    assert.equal(total.plannedTotal, 0);
    assert.equal(total.openSlot, null);
  });
});

describe("buildTimeline", () => {
  it("merges lines slot by slot and accumulates running totals", () => {
    const line = (actual: number) =>
      computeMetrics(
        buildSlots({
          assignment: hourly(80),
          entries: [entry("08:30", actual), entry("09:30", actual)],
          nowMinutes: at("10:30"),
        }),
        at("10:30"),
      );

    const timeline = buildTimeline([line(80), line(60)]);
    assert.equal(timeline.length, 10);
    assert.equal(timeline[0].target, 160);
    assert.equal(timeline[0].actual, 140);
    assert.equal(timeline[1].cumulativeActual, 280);
    assert.equal(timeline[1].cumulativeTarget, 320);
    // Nothing recorded for slot 3 - the actual line stops rather than dropping.
    assert.equal(timeline[2].actual, null);
    assert.equal(timeline[2].cumulativeActual, null);
  });
});

describe("computeMoney", () => {
  const m = computeMetrics(
    buildSlots({
      assignment: hourly(80),
      entries: [entry("08:30", 90), entry("09:30", 90)],
      nowMinutes: at("10:30"),
    }),
    at("10:30"),
  );

  it("values output and the gap against plan", () => {
    const money = computeMoney(m, 145, 1800);
    assert.ok(money);
    assert.equal(money.revenue, 180 * 145);
    // Two production hours worked by 10:30.
    assert.equal(m.workedMinutes, 120);
    assert.equal(money.cost, 2 * 1800);
    assert.equal(money.varianceValue, 20 * 145);
  });

  it("stays null when no rate per piece is set", () => {
    assert.equal(computeMoney(m, null, 1800), null);
  });
});
