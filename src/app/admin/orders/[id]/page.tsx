import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, Factory, Layers, PackageOpen, Target, Users } from "lucide-react";

import {
  AssignLineForm,
  EditAssignmentForm,
  RemoveAssignmentButton,
} from "@/app/admin/orders/[id]/assignment-forms";
import {
  DeleteOrderButton,
  OrderStatusForm,
} from "@/app/admin/orders/[id]/order-edit-form";
import { OrderThumb } from "@/components/order-thumb";
import { STAGE_ICON, StageTabs } from "@/components/stage-tabs";
import {
  Alert,
  Badge,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
} from "@/components/ui/surface";
import { KpiCard } from "@/components/kpi-card";
import { formatNumber } from "@/lib/metrics";
import {
  fetchAssignmentsForOrder,
  fetchLineInchargeMap,
  fetchLines,
  fetchOrder,
  fetchProfiles,
  fetchShiftTemplates,
} from "@/lib/queries";
import { PRODUCTION_HOURS_PER_DAY } from "@/lib/schedule";
import { formatDate } from "@/lib/time";
import {
  ORDER_STATUS_LABEL,
  STAGES,
  STAGE_LABEL,
  type ProductionStage,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: PageProps<"/admin/orders/[id]">): Promise<Metadata> {
  const { id } = await params;
  const order = await fetchOrder(id);
  return { title: order ? `${order.order_number} · Order` : "Order" };
}

function isStage(value: string | undefined): value is ProductionStage {
  return !!value && (STAGES as string[]).includes(value);
}

export default async function AdminOrderDetailPage({
  params,
  searchParams,
}: PageProps<"/admin/orders/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const stageParam = Array.isArray(sp.stage) ? sp.stage[0] : sp.stage;
  const stage: ProductionStage = isStage(stageParam) ? stageParam : "production";

  const [order, assignments, lines, templates, profiles, inchargeMap] =
    await Promise.all([
      fetchOrder(id),
      fetchAssignmentsForOrder(id),
      fetchLines(),
      fetchShiftTemplates(),
      fetchProfiles(),
      fetchLineInchargeMap(),
    ]);

  if (!order) notFound();

  const stageAssignments = assignments
    .filter((a) => a.stage === stage)
    .sort((a, b) => (a.line?.code ?? "").localeCompare(b.line?.code ?? ""));

  const counts = Object.fromEntries(
    STAGES.map((s) => [s, String(assignments.filter((a) => a.stage === s).length)]),
  ) as Record<ProductionStage, string>;

  const incharges = profiles.filter((p) => p.role === "line_incharge" && p.is_active);
  const StageIcon = STAGE_ICON[stage];

  // "Assigned" is per stage: every stage has to process the whole order, so
  // each one is measured against the full order quantity.
  const assignedPcs = stageAssignments.reduce(
    (sum, a) => sum + (a.target_quantity ?? 0),
    0,
  );
  const unassignedPcs = Math.max(0, order.quantity - assignedPcs);

  return (
    <div className="space-y-5">
      <Link
        href="/admin/orders"
        className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-ink-muted transition-colors hover:text-brand-600"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to orders
      </Link>

      {/* ------------------------------------------------- order summary */}
      <Card>
        <CardBody className="flex flex-wrap items-start gap-4">
          <OrderThumb src={order.image_url} alt={order.order_name} size={72} />

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl font-semibold tracking-tight">
                {order.order_number}
              </h1>
              <Badge tone="brand">{ORDER_STATUS_LABEL[order.status]}</Badge>
            </div>
            <p className="mt-0.5 text-sm text-ink-soft">{order.order_name}</p>

            <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
              {[
                { label: "Colour", value: order.color || "—" },
                { label: "Style", value: order.style || "—" },
                { label: "Quantity", value: `${formatNumber(order.quantity)} pcs` },
                { label: "Delivery", value: formatDate(order.delivery_date) },
              ].map((item) => (
                <div key={item.label}>
                  <dt className="text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
                    {item.label}
                  </dt>
                  <dd className="truncate font-medium text-ink">{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </CardBody>
      </Card>

      {/* ------------------------------------------------ stage switcher */}
      <div>
        <h2 className="mb-2.5 text-sm font-semibold text-ink-soft">
          Line assignments by stage
        </h2>
        <StageTabs
          active={stage}
          badges={counts}
          hrefFor={(s) => `/admin/orders/${order.id}?stage=${s}`}
        />
      </div>

      {/* ------------------------------------ assigned vs unassigned pieces */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard
          label="Order PCS"
          value={formatNumber(order.quantity)}
          unit="pcs"
          icon={Layers}
          accent="brand"
          hint="Total quantity on this order"
        />
        <KpiCard
          label="Assigned PCS"
          value={formatNumber(assignedPcs)}
          unit="pcs"
          icon={Factory}
          accent="neutral"
          progress={order.quantity > 0 ? assignedPcs / order.quantity : 0}
          hint={`Across ${stageAssignments.length} ${STAGE_LABEL[stage].toLowerCase()} line${stageAssignments.length === 1 ? "" : "s"}`}
        />
        <KpiCard
          label="Unassigned PCS"
          value={formatNumber(unassignedPcs)}
          unit="pcs"
          icon={PackageOpen}
          accent={unassignedPcs > 0 ? "behind" : "ahead"}
          hint={
            unassignedPcs > 0
              ? "Still to be given to a line"
              : "Fully assigned"
          }
        />
      </div>

      {/* ------------------------------------------- assignments for stage */}
      <Card>
        <CardHeader
          title={`${STAGE_LABEL[stage]} lines`}
          description={`Lines currently running the ${STAGE_LABEL[stage].toLowerCase()} stage for this order.`}
          icon={StageIcon}
        />

        {stageAssignments.length === 0 ? (
          <EmptyState
            icon={Factory}
            title={`No lines assigned to ${STAGE_LABEL[stage].toLowerCase()}`}
            description="Assign a line below so its in-charge can plan the day and record output."
          />
        ) : (
          <div className="divide-y divide-line">
            {stageAssignments.map((assignment) => {
              const people = inchargeMap.get(assignment.line_id) ?? [];
              const template = templates.find(
                (t) => t.id === assignment.shift_template_id,
              );

              return (
                <div key={assignment.id} className="p-4 sm:p-5">
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 font-medium text-ink">
                        <Factory className="size-4 text-brand-400" aria-hidden />
                        {assignment.line?.code} — {assignment.line?.name}
                        {!assignment.is_active && <Badge tone="clay">Paused</Badge>}
                      </p>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3.5" aria-hidden />
                          {assignment.method === "hourly"
                            ? `Hourly · ${PRODUCTION_HOURS_PER_DAY} scheduled entries`
                            : `Shift-based · ${template?.name ?? "no shift set"}`}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="size-3.5" aria-hidden />
                          {people.length > 0
                            ? people.map((p) => p.full_name || p.username).join(", ")
                            : "No in-charge assigned"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Target className="size-3.5" aria-hidden />
                          {assignment.daily_target
                            ? `${formatNumber(assignment.daily_target)} pcs/day · ${formatNumber(assignment.hourly_target ?? 0)} pcs/hour`
                            : "No target set"}
                        </span>
                        {assignment.target_quantity ? (
                          <span>
                            Stage total: {formatNumber(assignment.target_quantity)} pcs
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <RemoveAssignmentButton
                      assignmentId={assignment.id}
                      lineCode={assignment.line?.code ?? ""}
                    />
                  </div>

                  {people.length === 0 && (
                    <Alert tone="warning" className="mb-3">
                      Nobody is in charge of this line yet — assign one under{" "}
                      <Link href="/admin/lines" className="font-semibold underline">
                        Production Lines
                      </Link>{" "}
                      or when creating the user.
                    </Alert>
                  )}

                  <details className="group">
                    <summary className="inline-flex min-h-9 items-center text-[13px] font-medium text-brand-600 hover:text-brand-700">
                      Edit input method and targets
                    </summary>
                    <div className="mt-3 rounded-md border border-line bg-surface-muted p-3.5">
                      <EditAssignmentForm
                        assignment={assignment}
                        line={assignment.line}
                        templates={templates}
                      />
                    </div>
                  </details>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <AssignLineForm
        orderId={order.id}
        stage={stage}
        stageLabel={STAGE_LABEL[stage]}
        lines={lines}
        templates={templates}
        incharges={incharges}
        assignedLineIds={stageAssignments.map((a) => a.line_id)}
      />

      {/* ------------------------------------------------------ edit order */}
      <Card>
        <CardHeader
          title="Order settings"
          description="Order details are fixed after creation. Only the status can be changed."
        />
        <OrderStatusForm order={order} />
        <div className="border-t border-line px-4 py-3 sm:px-5">
          <DeleteOrderButton order={order} />
        </div>
      </Card>
    </div>
  );
}
