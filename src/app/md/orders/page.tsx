import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ClipboardList } from "lucide-react";

import { OrderThumb } from "@/components/order-thumb";
import { STAGE_ICON } from "@/components/stage-tabs";
import {
  Badge,
  Card,
  CardBody,
  EmptyState,
  PageHead,
  ProgressBar,
} from "@/components/ui/surface";
import { formatNumber, percent } from "@/lib/metrics";
import { fetchOrders } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/time";
import {
  ORDER_STATUS_LABEL,
  STAGES,
  STAGE_LABEL,
  type OrderStatus,
  type ProductionStage,
} from "@/lib/types";

export const metadata: Metadata = { title: "Orders" };
export const dynamic = "force-dynamic";

const STATUS_TONE: Record<OrderStatus, "brand" | "mint" | "clay" | "neutral"> = {
  planned: "neutral",
  in_progress: "brand",
  completed: "mint",
  on_hold: "clay",
};

export default async function MdOrdersPage() {
  const supabase = await createClient();
  const orders = await fetchOrders();

  const { data: rows } = await supabase
    .from("production_entries")
    .select("qty, assignment:order_assignments(order_id, stage)");

  // order id -> stage -> pieces done
  const totals = new Map<string, Partial<Record<ProductionStage, number>>>();
  for (const row of (rows as unknown as Array<{
    qty: number;
    assignment: { order_id: string; stage: ProductionStage } | null;
  }>) ?? []) {
    if (!row.assignment) continue;
    const byStage = totals.get(row.assignment.order_id) ?? {};
    byStage[row.assignment.stage] = (byStage[row.assignment.stage] ?? 0) + (row.qty ?? 0);
    totals.set(row.assignment.order_id, byStage);
  }

  return (
    <div className="space-y-5">
      <PageHead
        title="Orders"
        description="Every order and how far each stage has progressed. Select one to open its live dashboard."
      />

      {orders.length === 0 ? (
        <Card>
          <EmptyState
            icon={ClipboardList}
            title="No orders yet"
            description="Orders created by an admin appear here."
          />
        </Card>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {orders.map((order) => {
            const byStage = totals.get(order.id) ?? {};
            return (
              <Card key={order.id} className="transition-colors hover:border-brand-300">
                <CardBody>
                  <div className="flex items-start gap-3">
                    <OrderThumb src={order.image_url} alt={order.order_name} size={52} />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-[15px] font-semibold text-ink">
                          {order.order_number}
                        </span>
                        <Badge tone={STATUS_TONE[order.status]}>
                          {ORDER_STATUS_LABEL[order.status]}
                        </Badge>
                      </p>
                      <p className="truncate text-sm text-ink-soft">{order.order_name}</p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {formatNumber(order.quantity)} pcs
                        {order.color ? ` · ${order.color}` : ""}
                        {order.delivery_date
                          ? ` · due ${formatDate(order.delivery_date)}`
                          : ""}
                      </p>
                    </div>
                  </div>

                  <ul className="mt-4 space-y-2.5">
                    {STAGES.map((stage) => {
                      const done = byStage[stage] ?? 0;
                      const ratio = order.quantity > 0 ? done / order.quantity : 0;
                      const Icon = STAGE_ICON[stage];
                      return (
                        <li key={stage}>
                          <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                            <span className="inline-flex items-center gap-1.5 text-ink-soft">
                              <Icon className="size-3.5 text-brand-300" aria-hidden />
                              {STAGE_LABEL[stage]}
                            </span>
                            <span className="tnum text-ink-muted">
                              {formatNumber(done)} pcs · {percent(ratio)}
                            </span>
                          </div>
                          <ProgressBar
                            value={ratio}
                            label={`${order.order_number} ${STAGE_LABEL[stage]} progress`}
                          />
                        </li>
                      );
                    })}
                  </ul>

                  <Link
                    href={`/md?order=${order.id}&stage=production`}
                    className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-line-strong bg-surface px-4 text-sm font-medium text-ink transition-colors duration-200 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-600"
                  >
                    Open dashboard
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
