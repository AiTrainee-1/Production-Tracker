import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2, Gauge, Package, Target, TrendingUp } from "lucide-react";

import { LiveRefresh } from "@/app/md/md-controls";
import { OpenSlotCard, SlotList } from "@/app/line/[assignmentId]/entry-panel";
import { KpiCard } from "@/components/kpi-card";
import { OrderThumb } from "@/components/order-thumb";
import { STAGE_ICON } from "@/components/stage-tabs";
import { StatusPill } from "@/components/status-pill";
import { Alert, Badge, Card, CardBody } from "@/components/ui/surface";
import { requireRole } from "@/lib/auth";
import { formatNumber, formatSigned, percent } from "@/lib/metrics";
import { loadAssignmentDay, loadCarryForward } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { factoryNow, formatClock, formatDate } from "@/lib/time";
import { STAGE_LABEL } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: PageProps<"/line/[assignmentId]">): Promise<Metadata> {
  const { assignmentId } = await params;
  const day = await loadAssignmentDay(assignmentId);
  return {
    title: day
      ? `${day.assignment.line?.code} · ${day.assignment.order?.order_number}`
      : "Line",
  };
}

export default async function LineAssignmentPage({
  params,
}: PageProps<"/line/[assignmentId]">) {
  const profile = await requireRole(["line_incharge", "admin"]);
  const { assignmentId } = await params;

  const [day, carried] = await Promise.all([
    loadAssignmentDay(assignmentId),
    loadCarryForward(assignmentId),
  ]);
  if (!day) notFound();

  // Line in-charges may only open lines they actually run.
  if (profile.role === "line_incharge") {
    const supabase = await createClient();
    const { data: allowed } = await supabase
      .from("line_incharges")
      .select("line_id")
      .eq("line_id", day.assignment.line_id)
      .eq("profile_id", profile.id)
      .maybeSingle();

    if (!allowed) redirect("/line");
  }

  const { assignment, performance } = day;
  const { metrics } = performance;
  const order = assignment.order;
  const StageIcon = STAGE_ICON[assignment.stage];
  const now = factoryNow();

  const hasTarget = metrics.plannedTotal > 0;
  const hourTarget =
    assignment.hourly_target ??
    (metrics.totalSlots > 0 ? Math.round(metrics.plannedTotal / metrics.totalSlots) : 0);

  return (
    <div className="space-y-4">
      <LiveRefresh seconds={120} />

      <Link
        href="/line"
        className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-ink-muted transition-colors hover:text-brand-600"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to my lines
      </Link>

      {/* ------------------------------------------------------- header */}
      <Card>
        <CardBody className="flex flex-wrap items-start gap-4">
          <OrderThumb src={order?.image_url} alt="" size={56} />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-brand-500 px-1.5 py-0.5 font-display text-xs font-semibold text-white">
                {assignment.line?.code}
              </span>
              <span className="font-display text-lg font-semibold text-ink">
                {order?.order_number}
              </span>
              <Badge tone="brand">
                <StageIcon className="size-3" aria-hidden />
                {STAGE_LABEL[assignment.stage]}
              </Badge>
              <Badge tone={assignment.method === "hourly" ? "brand" : "sage"}>
                {assignment.method === "hourly" ? "Hourly entry" : "Shift entry"}
              </Badge>
            </p>
            <p className="mt-0.5 truncate text-sm text-ink-soft">
              {order?.order_name}
              {order?.color ? ` · ${order.color}` : ""}
              {order?.style ? ` · ${order.style}` : ""}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {formatDate(day.date)} · now {now.clock}
            </p>
          </div>
          <StatusPill status={metrics.status} />
        </CardBody>
      </Card>

      {/* --------------------------------------------------------- KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="Day target"
          value={formatNumber(metrics.plannedTotal)}
          unit="pcs"
          icon={Target}
          accent="brand"
          hint={`${formatNumber(hourTarget)} pcs per hour · set by admin`}
        />
        <KpiCard
          label="Produced"
          value={formatNumber(metrics.actualTotal)}
          unit="pcs"
          icon={Package}
          accent={metrics.status === "behind" ? "behind" : "ahead"}
          progress={metrics.achievement}
          progressTone={metrics.status === "behind" ? "behind" : "ahead"}
          hint={`${metrics.filledSlots} of ${metrics.totalSlots} entries recorded`}
        />
        <KpiCard
          label="Against plan"
          value={formatSigned(metrics.variance)}
          unit="pcs"
          icon={Gauge}
          accent={metrics.variance < 0 ? "behind" : "ahead"}
          hint={`Should be ${formatNumber(metrics.plannedToNow)} pcs by now`}
        />
        <KpiCard
          label="Forecast"
          value={formatNumber(metrics.projected)}
          unit="pcs"
          icon={TrendingUp}
          accent="neutral"
          hint={
            hasTarget
              ? `${percent(metrics.achievement)} of target so far`
              : "Waiting on an admin target"
          }
        />
      </div>

      {!hasTarget && (
        <Alert tone="warning" title="No target set for this line">
          An administrator sets the day and hour targets on the order. Until
          then your entries are recorded but there is nothing to measure them
          against.
        </Alert>
      )}

      {/* Yesterday's final hour is recorded this morning, by design. */}
      {carried && (
        <OpenSlotCard
          assignmentId={assignment.id}
          date={carried.date}
          slot={carried.slot}
          carriedFrom={formatDate(carried.date)}
        />
      )}

      {/* --------------------------------------------------- entry point */}
      {metrics.openSlot ? (
        <OpenSlotCard
          assignmentId={assignment.id}
          date={day.date}
          slot={metrics.openSlot}
        />
      ) : metrics.nextSlot ? (
        <Alert
          tone="info"
          title={
            metrics.nextSlot.carriesToNextDay
              ? `${metrics.nextSlot.label} is recorded tomorrow morning`
              : `Next entry at ${formatClock(metrics.nextSlot.end)}`
          }
        >
          {metrics.nextSlot.label} covers {formatClock(metrics.nextSlot.start)} to{" "}
          {formatClock(metrics.nextSlot.end)}, target{" "}
          {formatNumber(metrics.nextSlot.target)} pieces.{" "}
          {metrics.nextSlot.carriesToNextDay
            ? "The last hour of the day is always entered the next morning."
            : `The form opens at ${formatClock(metrics.nextSlot.end)}.`}
        </Alert>
      ) : (
        <Alert tone="success" title="All entries recorded for today">
          {formatNumber(metrics.actualTotal)} pieces against a target of{" "}
          {formatNumber(metrics.plannedTotal)}.{" "}
          <CheckCircle2 className="inline size-4 align-text-bottom" aria-hidden />
        </Alert>
      )}

      <SlotList slots={metrics.slots} />
    </div>
  );
}
