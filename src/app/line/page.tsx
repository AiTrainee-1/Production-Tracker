import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock, Factory } from "lucide-react";

import { OrderThumb } from "@/components/order-thumb";
import { STAGE_ICON } from "@/components/stage-tabs";
import { StatusPill } from "@/components/status-pill";
import {
  Alert,
  Badge,
  Card,
  CardBody,
  EmptyState,
  PageHead,
  ProgressBar,
} from "@/components/ui/surface";
import { requireRole } from "@/lib/auth";
import { formatNumber, formatSigned, percent } from "@/lib/metrics";
import { loadInchargeBoard } from "@/lib/queries";
import { factoryNow, formatClock, formatDate } from "@/lib/time";
import { STAGE_LABEL } from "@/lib/types";

export const metadata: Metadata = { title: "My lines" };
export const dynamic = "force-dynamic";

export default async function LineHomePage() {
  const profile = await requireRole(["line_incharge", "admin"]);
  const board = await loadInchargeBoard(profile.id);
  const now = factoryNow();

  return (
    <div className="space-y-5">
      <PageHead
        title="My lines"
        description={`Today is ${formatDate(now.date)} · ${now.clock}. Record output at each scheduled entry time.`}
      />

      {board.length === 0 ? (
        <Card>
          <EmptyState
            icon={Factory}
            title="No lines assigned to you"
            description="An administrator needs to put you in charge of a production line and assign an order to it."
          />
        </Card>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {board.map(({ assignment, line, metrics }) => {
            const StageIcon = STAGE_ICON[assignment.stage];
            const order = assignment.order;
            const open = metrics.openSlot;
            const next = metrics.nextSlot;

            return (
              <Card
                key={assignment.id}
                className="flex flex-col transition-colors hover:border-brand-300"
              >
                <CardBody className="flex flex-1 flex-col">
                  <div className="flex items-start gap-3">
                    <OrderThumb src={order?.image_url} alt="" size={48} />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-brand-500 px-1.5 py-0.5 font-display text-[11px] font-semibold text-white">
                          {line?.code}
                        </span>
                        <span className="font-display text-[15px] font-semibold text-ink">
                          {order?.order_number}
                        </span>
                      </p>
                      <p className="truncate text-sm text-ink-soft">{order?.order_name}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                        <span className="inline-flex items-center gap-1">
                          <StageIcon className="size-3.5 text-brand-300" aria-hidden />
                          {STAGE_LABEL[assignment.stage]}
                        </span>
                        <Badge tone={assignment.method === "hourly" ? "brand" : "sage"}>
                          {assignment.method === "hourly" ? "Hourly" : "Shift"}
                        </Badge>
                      </p>
                    </div>
                  </div>

                  {metrics.plannedTotal === 0 ? (
                    <Alert tone="warning" className="mt-3">
                      No target set by the administrator yet.
                    </Alert>
                  ) : (
                    <>
                      <div className="mt-4 flex items-end justify-between gap-2">
                        <p className="tnum">
                          <span className="font-display text-2xl font-semibold text-ink">
                            {formatNumber(metrics.actualTotal)}
                          </span>
                          <span className="text-sm text-ink-muted">
                            {" / "}
                            {formatNumber(metrics.plannedTotal)} pcs
                          </span>
                        </p>
                        <StatusPill status={metrics.status} size="sm" />
                      </div>
                      <ProgressBar
                        value={metrics.achievement}
                        tone={metrics.status === "behind" ? "behind" : "ahead"}
                        className="mt-2"
                        label={`${line?.code} progress`}
                      />
                      <p className="tnum mt-1.5 text-xs text-ink-muted">
                        {percent(metrics.achievement)} of target ·{" "}
                        {formatSigned(metrics.variance)} pcs against plan by now
                      </p>
                    </>
                  )}

                  <div className="mt-3 flex-1 rounded-md border border-line bg-surface-muted px-3 py-2.5">
                    <p className="text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
                      Next entry
                    </p>
                    {open ? (
                      <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm font-medium text-ink">
                        <Clock className="size-4 text-clay-600" aria-hidden />
                        {open.label} — due now
                        {open.overdue && <Badge tone="clay">Overdue</Badge>}
                      </p>
                    ) : next ? (
                      <p className="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-ink">
                        <Clock className="size-4 text-brand-400" aria-hidden />
                        {next.label} at {formatClock(next.end)}
                      </p>
                    ) : (
                      <p className="mt-0.5 text-sm font-medium text-mint-700">
                        All entries recorded for today.
                      </p>
                    )}
                    <p className="mt-1 text-xs text-ink-muted">
                      {metrics.filledSlots} of {metrics.totalSlots} entries recorded
                    </p>
                  </div>

                  <Link
                    href={`/line/${assignment.id}`}
                    className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-brand-500 px-4 text-sm font-medium text-white transition-colors duration-200 hover:bg-brand-600"
                  >
                    Open line
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
