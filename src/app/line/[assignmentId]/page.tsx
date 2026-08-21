import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2, Gauge, Package, Target, TrendingUp } from "lucide-react";

import { LiveRefresh } from "@/app/md/md-controls";
import { NextSlotCard, SlotList } from "@/app/line/[assignmentId]/entry-panel";
import { PlanningForm } from "@/app/line/[assignmentId]/planning-form";
import { KpiCard } from "@/components/kpi-card";
import { OrderThumb } from "@/components/order-thumb";
import { STAGE_ICON } from "@/components/stage-tabs";
import { StatusPill } from "@/components/status-pill";
import { Alert, Badge, Card, CardBody } from "@/components/ui/surface";
import { requireRole } from "@/lib/auth";
import { formatNumber, formatSigned, percent } from "@/lib/metrics";
import { loadAssignmentDay } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { factoryNow, formatDate, formatRange } from "@/lib/time";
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

  const day = await loadAssignmentDay(assignmentId);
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
  const { metrics, plan } = performance;
  const order = assignment.order;
  const StageIcon = STAGE_ICON[assignment.stage];
  const unit = assignment.method === "hourly" ? "hour" : "shift";
  const now = factoryNow();

  const nextSlot = metrics.nextOpenSlot;
  const openNow = nextSlot && nextSlot.state !== "upcoming" ? nextSlot : null;
  const hasPlan = metrics.plannedTotal > 0;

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
                {assignment.method === "hourly" ? "Hourly input" : "Shift input"}
              </Badge>
            </p>
            <p className="mt-0.5 truncate text-sm text-ink-soft">
              {order?.order_name}
              {order?.color ? ` · ${order.color}` : ""}
              {order?.style ? ` · ${order.style}` : ""}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {formatDate(day.date)} · working{" "}
              {formatRange(assignment.work_start, assignment.work_end)} · now {now.clock}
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
          hint={`${metrics.totalSlots} ${unit}s planned`}
        />
        <KpiCard
          label="Produced"
          value={formatNumber(metrics.actualTotal)}
          unit="pcs"
          icon={Package}
          accent={metrics.status === "behind" ? "behind" : "ahead"}
          progress={metrics.achievement}
          progressTone={metrics.status === "behind" ? "behind" : "ahead"}
          hint={`${metrics.filledSlots} of ${metrics.totalSlots} ${unit}s recorded`}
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
          hint={hasPlan ? `${percent(metrics.achievement)} of target so far` : "Set a plan first"}
        />
      </div>

      {!hasPlan && (
        <Alert tone="warning" title="Set today's plan first">
          Enter the day target below. Without a plan the MD dashboard cannot show
          whether this line is running at a profit or a loss.
        </Alert>
      )}

      {/* --------------------------------------------------- entry focus */}
      {hasPlan &&
        (openNow ? (
          <NextSlotCard
            assignmentId={assignment.id}
            date={day.date}
            slot={openNow}
            unit={unit}
          />
        ) : nextSlot ? (
          <Alert tone="info" title={`Next ${unit}: ${nextSlot.label}`}>
            Opens at {formatRange(nextSlot.start, nextSlot.end).split(" – ")[0]}. Target{" "}
            {formatNumber(nextSlot.target)} pieces.
          </Alert>
        ) : (
          <Alert tone="success" title="Every slot recorded">
            {formatNumber(metrics.actualTotal)} pieces logged against a target of{" "}
            {formatNumber(metrics.plannedTotal)}.{" "}
            <CheckCircle2 className="inline size-4 align-text-bottom" aria-hidden />
          </Alert>
        ))}

      {/* -------------------------------------------------- slots + plan */}
      {metrics.slots.length > 0 && (
        <SlotList
          assignmentId={assignment.id}
          date={day.date}
          slots={metrics.slots}
          unit={unit}
        />
      )}

      <PlanningForm
        assignmentId={assignment.id}
        date={day.date}
        method={assignment.method}
        slots={metrics.slots}
        plan={plan}
      />
    </div>
  );
}
