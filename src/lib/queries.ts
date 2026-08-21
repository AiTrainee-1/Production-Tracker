import { createClient } from "@/lib/supabase/server";
import {
  aggregateMetrics,
  buildSlots,
  type Slot,
  buildTimeline,
  computeMetrics,
  computeMoney,
  type MoneyImpact,
  type StageMetrics,
  type TimelinePoint,
} from "@/lib/metrics";
import { factoryNow, shiftDate } from "@/lib/time";
import type {
  Order,
  OrderAssignment,
  ProductionEntry,
  ProductionLine,
  ProductionStage,
  Profile,
  ShiftSlot,
  ShiftTemplate,
} from "@/lib/types";

export type LinePerformance = {
  assignment: AssignmentRow;
  line: ProductionLine;
  metrics: StageMetrics;
  money: MoneyImpact | null;
};

export type StageBoard = {
  order: Order;
  stage: ProductionStage;
  date: string;
  nowMinutes: number;
  lines: LinePerformance[];
  totals: StageMetrics;
  timeline: TimelinePoint[];
  money: MoneyImpact | null;
  /** Everything this stage has produced for this order, across all dates */
  cumulative: number;
  pending: number;
  history: Array<{ date: string; target: number; actual: number }>;
};

/* ------------------------------------------------------------ primitives */

export async function fetchOrders(): Promise<Order[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });
  return (data as Order[]) ?? [];
}

export async function fetchOrder(id: string): Promise<Order | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("orders").select("*").eq("id", id).maybeSingle();
  return (data as Order) ?? null;
}

export async function fetchLines(): Promise<ProductionLine[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("production_lines")
    .select("*")
    .order("code", { ascending: true });
  return (data as ProductionLine[]) ?? [];
}

export async function fetchShiftTemplates(): Promise<
  Array<ShiftTemplate & { slots: ShiftSlot[] }>
> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("shift_templates")
    .select("*, slots:shift_slots(*)")
    .order("created_at", { ascending: true });

  return ((data as Array<ShiftTemplate & { slots: ShiftSlot[] }>) ?? []).map((t) => ({
    ...t,
    slots: [...(t.slots ?? [])].sort(
      (a, b) => a.sort_order - b.sort_order || a.start_time.localeCompare(b.start_time),
    ),
  }));
}

export async function fetchProfiles(): Promise<Profile[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });
  return (data as Profile[]) ?? [];
}

export async function fetchLineInchargeMap(): Promise<Map<string, Profile[]>> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("line_incharges")
    .select("line_id, profile:profiles(*)");

  const map = new Map<string, Profile[]>();
  for (const row of (data as unknown as Array<{ line_id: string; profile: Profile | null }>) ?? []) {
    if (!row.profile) continue;
    const list = map.get(row.line_id) ?? [];
    list.push(row.profile);
    map.set(row.line_id, list);
  }
  return map;
}

export type AssignmentRow = OrderAssignment & {
  line: ProductionLine;
  order: Order;
};

export async function fetchAssignmentsForOrder(
  orderId: string,
): Promise<AssignmentRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("order_assignments")
    .select("*, line:production_lines(*), order:orders(*)")
    .eq("order_id", orderId);
  return (data as AssignmentRow[]) ?? [];
}

/** Assignments for the lines this in-charge is responsible for. */
export async function fetchAssignmentsForIncharge(
  profileId: string,
): Promise<AssignmentRow[]> {
  const supabase = await createClient();

  const { data: lineRows } = await supabase
    .from("line_incharges")
    .select("line_id")
    .eq("profile_id", profileId);

  const lineIds = ((lineRows as Array<{ line_id: string }>) ?? []).map((r) => r.line_id);
  if (lineIds.length === 0) return [];

  const { data } = await supabase
    .from("order_assignments")
    .select("*, line:production_lines(*), order:orders(*)")
    .in("line_id", lineIds)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  return (data as AssignmentRow[]) ?? [];
}

export async function fetchAssignment(id: string): Promise<AssignmentRow | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("order_assignments")
    .select("*, line:production_lines(*), order:orders(*)")
    .eq("id", id)
    .maybeSingle();
  return (data as AssignmentRow) ?? null;
}

/* --------------------------------------------------------- board builder */

type DayContext = {
  entries: Map<string, ProductionEntry[]>;
  shiftSlots: Map<string, ShiftSlot[]>;
};

async function loadDayContext(
  assignments: OrderAssignment[],
  date: string,
): Promise<DayContext> {
  const supabase = await createClient();
  const ids = assignments.map((a) => a.id);

  const templateIds = [
    ...new Set(
      assignments
        .filter((a) => a.method === "shift" && a.shift_template_id)
        .map((a) => a.shift_template_id as string),
    ),
  ];

  const [entriesRes, slotsRes] = await Promise.all([
    ids.length
      ? supabase
          .from("production_entries")
          .select("*")
          .in("assignment_id", ids)
          .eq("entry_date", date)
      : Promise.resolve({ data: [] as unknown[] }),
    templateIds.length
      ? supabase.from("shift_slots").select("*").in("template_id", templateIds)
      : Promise.resolve({ data: [] as unknown[] }),
  ]);

  const entries = new Map<string, ProductionEntry[]>();
  for (const row of (entriesRes.data as ProductionEntry[]) ?? []) {
    const list = entries.get(row.assignment_id) ?? [];
    list.push(row);
    entries.set(row.assignment_id, list);
  }

  const shiftSlots = new Map<string, ShiftSlot[]>();
  for (const row of (slotsRes.data as ShiftSlot[]) ?? []) {
    const list = shiftSlots.get(row.template_id) ?? [];
    list.push(row);
    shiftSlots.set(row.template_id, list);
  }

  return { entries, shiftSlots };
}

function buildLinePerformance(
  assignment: AssignmentRow,
  ctx: DayContext,
  nowMinutes: number,
  ratePerPiece: number | null,
  isToday = true,
): LinePerformance {
  // Targets come straight off the assignment - what the admin set is what
  // the in-charge sees and what the MD is measured against.
  const slots = buildSlots({
    assignment,
    shiftSlots: assignment.shift_template_id
      ? (ctx.shiftSlots.get(assignment.shift_template_id) ?? [])
      : [],
    entries: ctx.entries.get(assignment.id) ?? [],
    nowMinutes,
    isToday,
  });

  const metrics = computeMetrics(slots, nowMinutes);

  return {
    assignment,
    line: assignment.line,
    metrics,
    money: computeMoney(metrics, ratePerPiece, assignment.line?.hourly_cost),
  };
}

/** Everything the MD's stage tab needs for one order + one stage + one day. */
export async function loadStageBoard(
  orderId: string,
  stage: ProductionStage,
  date?: string,
): Promise<StageBoard | null> {
  const supabase = await createClient();
  const order = await fetchOrder(orderId);
  if (!order) return null;

  const now = factoryNow();
  const day = date ?? now.date;
  // Past days are fully elapsed; future days have not started.
  const nowMinutes = day === now.date ? now.minutes : day < now.date ? 24 * 60 : 0;

  const { data: assignmentData } = await supabase
    .from("order_assignments")
    .select("*, line:production_lines(*), order:orders(*)")
    .eq("order_id", orderId)
    .eq("stage", stage);

  const assignments = ((assignmentData as AssignmentRow[]) ?? []).sort((a, b) =>
    (a.line?.code ?? "").localeCompare(b.line?.code ?? ""),
  );

  const ctx = await loadDayContext(assignments, day);
  const isToday = day === now.date;
  const lines = assignments.map((a) =>
    buildLinePerformance(a, ctx, nowMinutes, order.rate_per_piece, isToday),
  );

  const totals = aggregateMetrics(lines.map((l) => l.metrics));
  const timeline = buildTimeline(lines.map((l) => l.metrics));

  // Cumulative output for this stage across every day recorded so far.
  const ids = assignments.map((a) => a.id);
  let cumulative = 0;
  const history: Array<{ date: string; target: number; actual: number }> = [];

  if (ids.length) {
    const { data: allEntries } = await supabase
      .from("production_entries")
      .select("qty")
      .in("assignment_id", ids);

    cumulative = ((allEntries as Array<{ qty: number }>) ?? []).reduce(
      (sum, e) => sum + (e.qty ?? 0),
      0,
    );

    const { data: recentEntries } = await supabase
      .from("production_entries")
      .select("entry_date, qty")
      .in("assignment_id", ids)
      .gte("entry_date", shiftDate(day, -13))
      .lte("entry_date", day);

    // One day's target is the sum of the current admin targets on the lines
    // running this stage, so the trend compares like with like.
    const dailyTarget = lines.reduce((sum, l) => sum + l.metrics.plannedTotal, 0);

    const byDate = new Map<string, { target: number; actual: number }>();
    for (const e of (recentEntries as Array<{ entry_date: string; qty: number }>) ?? []) {
      const bucket = byDate.get(e.entry_date) ?? { target: dailyTarget, actual: 0 };
      bucket.actual += e.qty ?? 0;
      byDate.set(e.entry_date, bucket);
    }

    history.push(
      ...[...byDate.entries()]
        .map(([d, v]) => ({ date: d, ...v }))
        .sort((a, b) => a.date.localeCompare(b.date)),
    );
  }

  return {
    order,
    stage,
    date: day,
    nowMinutes,
    lines,
    totals,
    timeline,
    money: computeMoney(totals, order.rate_per_piece, null),
    cumulative,
    pending: Math.max(0, order.quantity - cumulative),
    history,
  };
}


/**
 * The previous production day's final entry, which by design is made the
 * following morning. Returns null when there is nothing outstanding.
 */
export async function loadCarryForward(assignmentId: string): Promise<{
  date: string;
  slot: Slot;
} | null> {
  const assignment = await fetchAssignment(assignmentId);
  if (!assignment || assignment.method !== "hourly") return null;

  const supabase = await createClient();
  const today = factoryNow().date;

  // The most recent day this line actually produced anything.
  const { data: recent } = await supabase
    .from("production_entries")
    .select("entry_date")
    .eq("assignment_id", assignmentId)
    .lt("entry_date", today)
    .order("entry_date", { ascending: false })
    .limit(1);

  const lastDay = (recent as Array<{ entry_date: string }> | null)?.[0]?.entry_date;
  if (!lastDay) return null;

  const { data: entries } = await supabase
    .from("production_entries")
    .select("*")
    .eq("assignment_id", assignmentId)
    .eq("entry_date", lastDay);

  const slots = buildSlots({
    assignment,
    entries: (entries as ProductionEntry[]) ?? [],
    // That day is over, and its "next morning" has arrived.
    nowMinutes: 24 * 60,
    isToday: false,
  });

  const carried = slots.find((s) => s.carriesToNextDay);
  if (!carried || carried.state === "filled") return null;

  return { date: lastDay, slot: carried };
}

/**
 * One row per order for the MD's home list: the order plus its Production
 * stage figures for the day.
 */
export type OrderSummary = {
  order: Order;
  metrics: StageMetrics;
  money: MoneyImpact | null;
  lineCount: number;
  cumulative: number;
  pending: number;
};

export async function loadOrderSummaries(date?: string): Promise<OrderSummary[]> {
  const supabase = await createClient();
  const orders = await fetchOrders();
  if (orders.length === 0) return [];

  const now = factoryNow();
  const day = date ?? now.date;
  const nowMinutes = day === now.date ? now.minutes : day < now.date ? 24 * 60 : 0;

  const { data: assignmentData } = await supabase
    .from("order_assignments")
    .select("*, line:production_lines(*), order:orders(*)")
    .eq("stage", "production")
    .eq("is_active", true);

  const assignments = (assignmentData as AssignmentRow[]) ?? [];
  const ctx = await loadDayContext(assignments, day);

  // All-time production output per order, for the pending figure.
  const ids = assignments.map((a) => a.id);
  const byAssignment = new Map<string, string>(
    assignments.map((a) => [a.id, a.order_id]),
  );
  const cumulativeByOrder = new Map<string, number>();

  if (ids.length) {
    const { data: allEntries } = await supabase
      .from("production_entries")
      .select("assignment_id, qty")
      .in("assignment_id", ids);

    for (const row of (allEntries as Array<{ assignment_id: string; qty: number }>) ?? []) {
      const orderId = byAssignment.get(row.assignment_id);
      if (!orderId) continue;
      cumulativeByOrder.set(orderId, (cumulativeByOrder.get(orderId) ?? 0) + (row.qty ?? 0));
    }
  }

  return orders.map((order) => {
    const mine = assignments.filter((a) => a.order_id === order.id);
    const perLine = mine.map((a) =>
      buildLinePerformance(a, ctx, nowMinutes, order.rate_per_piece, day === now.date),
    );
    const metrics = aggregateMetrics(perLine.map((l) => l.metrics));
    const cumulative = cumulativeByOrder.get(order.id) ?? 0;

    return {
      order,
      metrics,
      money: computeMoney(metrics, order.rate_per_piece, null),
      lineCount: mine.length,
      cumulative,
      pending: Math.max(0, order.quantity - cumulative),
    };
  });
}

/** Compact today-at-a-glance figures across every active order. */
export type FactorySummary = {
  date: string;
  totals: StageMetrics;
  byStage: Record<ProductionStage, StageMetrics>;
  activeOrders: number;
  activeLines: number;
};

export async function loadFactorySummary(): Promise<FactorySummary> {
  const supabase = await createClient();
  const now = factoryNow();

  const { data: assignmentData } = await supabase
    .from("order_assignments")
    .select("*, line:production_lines(*), order:orders(*)")
    .eq("is_active", true);

  const assignments = ((assignmentData as AssignmentRow[]) ?? []).filter(
    (a) => a.order && a.order.status !== "completed",
  );

  const ctx = await loadDayContext(assignments, now.date);
  const perAssignment = assignments.map((a) =>
    buildLinePerformance(a, ctx, now.minutes, a.order?.rate_per_piece ?? null),
  );

  const byStage = {
    production: aggregateMetrics(
      perAssignment.filter((p) => p.assignment.stage === "production").map((p) => p.metrics),
    ),
    checking: aggregateMetrics(
      perAssignment.filter((p) => p.assignment.stage === "checking").map((p) => p.metrics),
    ),
    ironing: aggregateMetrics(
      perAssignment.filter((p) => p.assignment.stage === "ironing").map((p) => p.metrics),
    ),
    packing: aggregateMetrics(
      perAssignment.filter((p) => p.assignment.stage === "packing").map((p) => p.metrics),
    ),
  } satisfies Record<ProductionStage, StageMetrics>;

  return {
    date: now.date,
    totals: aggregateMetrics(perAssignment.map((p) => p.metrics)),
    byStage,
    activeOrders: new Set(assignments.map((a) => a.order_id)).size,
    activeLines: new Set(assignments.map((a) => a.line_id)).size,
  };
}

/** One in-charge's assignments with today's live metrics attached. */
export async function loadInchargeBoard(profileId: string): Promise<LinePerformance[]> {
  const assignments = await fetchAssignmentsForIncharge(profileId);
  if (assignments.length === 0) return [];

  const now = factoryNow();
  const ctx = await loadDayContext(assignments, now.date);

  return assignments.map((a) =>
    buildLinePerformance(a, ctx, now.minutes, a.order?.rate_per_piece ?? null),
  );
}

/** A single assignment's day: slots + metrics, for the entry screen. */
export async function loadAssignmentDay(
  assignmentId: string,
  date?: string,
): Promise<{
  assignment: AssignmentRow;
  performance: LinePerformance;
  shiftSlots: ShiftSlot[];
  date: string;
  nowMinutes: number;
} | null> {
  const assignment = await fetchAssignment(assignmentId);
  if (!assignment) return null;

  const now = factoryNow();
  const day = date ?? now.date;
  const nowMinutes = day === now.date ? now.minutes : day < now.date ? 24 * 60 : 0;

  const ctx = await loadDayContext([assignment], day);

  return {
    assignment,
    performance: buildLinePerformance(
      assignment,
      ctx,
      nowMinutes,
      assignment.order?.rate_per_piece ?? null,
      day === now.date,
    ),
    shiftSlots: assignment.shift_template_id
      ? (ctx.shiftSlots.get(assignment.shift_template_id) ?? [])
      : [],
    date: day,
    nowMinutes,
  };
}
