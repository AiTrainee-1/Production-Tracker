import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList } from "lucide-react";

import { DatePicker, LiveRefresh, OrderPicker } from "@/app/md/md-controls";
import { StageBoardView } from "@/app/md/stage-board";
import { OrderThumb } from "@/components/order-thumb";
import { StageTabs } from "@/components/stage-tabs";
import { Badge, Card, CardBody, EmptyState, PageHead } from "@/components/ui/surface";
import { requireRole } from "@/lib/auth";
import { formatNumber } from "@/lib/metrics";
import { fetchOrders, loadStageBoard } from "@/lib/queries";
import { factoryNow, formatDate } from "@/lib/time";
import {
  ORDER_STATUS_LABEL,
  STAGES,
  STAGE_LABEL,
  type ProductionStage,
} from "@/lib/types";

export const metadata: Metadata = { title: "Production Dashboard" };
export const dynamic = "force-dynamic";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function isStage(value: string | undefined): value is ProductionStage {
  return !!value && (STAGES as string[]).includes(value);
}

export default async function MdDashboardPage({ searchParams }: PageProps<"/md">) {
  const profile = await requireRole(["md", "admin"]);
  const sp = await searchParams;
  const orders = await fetchOrders();

  if (orders.length === 0) {
    return (
      <div className="space-y-5">
        <PageHead title="Production Dashboard" />
        <Card>
          <EmptyState
            icon={ClipboardList}
            title="No orders yet"
            description="Once an admin creates an order and assigns production lines, its live status appears here."
          />
        </Card>
      </div>
    );
  }

  const now = factoryNow();
  const stageParam = one(sp.stage);
  const stage: ProductionStage = isStage(stageParam) ? stageParam : "production";

  const requestedOrder = one(sp.order);
  const order = orders.find((o) => o.id === requestedOrder) ?? orders[0];

  const requestedDate = one(sp.date);
  const date =
    requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) && requestedDate <= now.date
      ? requestedDate
      : now.date;

  const board = await loadStageBoard(order.id, stage, date);
  const isToday = date === now.date;

  const keep = (next: ProductionStage) => {
    const params = new URLSearchParams({ order: order.id, stage: next });
    if (!isToday) params.set("date", date);
    return `/md?${params.toString()}`;
  };

  return (
    <div className="space-y-4">
      {isToday && <LiveRefresh />}

      <PageHead
        title="Production Dashboard"
        description={
          isToday
            ? `Live position at ${now.clock} · ${formatDate(date)}`
            : `Historical view · ${formatDate(date)}`
        }
      />

      {/* --------------------------------------------- order + date picker */}
      <Card>
        <CardBody className="flex flex-wrap items-end gap-4">
          <OrderPicker orders={orders} selectedId={order.id} />
          <DatePicker date={date} today={now.date} />
        </CardBody>

        <div className="flex flex-wrap items-center gap-4 border-t border-line px-4 py-3 sm:px-5">
          <OrderThumb src={order.image_url} alt={order.order_name} size={52} />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2">
              <span className="font-display text-base font-semibold text-ink">
                {order.order_number}
              </span>
              <Badge tone="brand">{ORDER_STATUS_LABEL[order.status]}</Badge>
            </p>
            <p className="truncate text-sm text-ink-soft">{order.order_name}</p>
          </div>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs sm:grid-cols-4">
            {[
              { label: "Colour", value: order.color || "—" },
              { label: "Style", value: order.style || "—" },
              { label: "Quantity", value: `${formatNumber(order.quantity)} pcs` },
              { label: "Delivery", value: formatDate(order.delivery_date) },
            ].map((item) => (
              <div key={item.label}>
                <dt className="text-[10px] font-semibold tracking-wide text-ink-muted uppercase">
                  {item.label}
                </dt>
                <dd className="truncate font-medium text-ink">{item.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Card>

      {/* ------------------------------------------------------ stage tabs */}
      <StageTabs active={stage} hrefFor={keep} />

      <h2 className="sr-only">{STAGE_LABEL[stage]} stage</h2>

      {board ? (
        <StageBoardView board={board} canEdit={profile.role === "admin"} />
      ) : (
        <Card>
          <EmptyState title="Order not found" description="It may have been deleted." />
        </Card>
      )}

      <p className="text-xs text-ink-muted">
        Looking for another order?{" "}
        <Link href="/md/orders" className="font-medium underline">
          See every order at a glance
        </Link>
        .
      </p>
    </div>
  );
}
