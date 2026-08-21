import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList, SearchX } from "lucide-react";

import { DatePicker, LiveRefresh, OrderPicker } from "@/app/md/md-controls";
import { OrderSearch } from "@/app/md/order-search";
import { StageBoardView } from "@/app/md/stage-board";
import { OrderSummaryCard } from "@/components/order-summary-card";
import { OrderThumb } from "@/components/order-thumb";
import { StageTabs } from "@/components/stage-tabs";
import { Badge, Card, CardBody, EmptyState, PageHead } from "@/components/ui/surface";
import { requireRole } from "@/lib/auth";
import { formatNumber } from "@/lib/metrics";
import { fetchOrders, loadOrderSummaries, loadStageBoard } from "@/lib/queries";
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
  const now = factoryNow();

  const requestedDate = one(sp.date);
  const date =
    requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) && requestedDate <= now.date
      ? requestedDate
      : now.date;
  const isToday = date === now.date;

  /* ------------------------------------------------------------------
   * One order selected -> the full stage board, exactly as before.
   * ---------------------------------------------------------------- */
  const selectedId = one(sp.order);
  if (selectedId) {
    const orders = await fetchOrders();
    const order = orders.find((o) => o.id === selectedId) ?? orders[0];

    if (order) {
      const stageParam = one(sp.stage);
      const stage: ProductionStage = isStage(stageParam) ? stageParam : "production";
      const board = await loadStageBoard(order.id, stage, date);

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
            action={
              <Link
                href="/md"
                className="inline-flex min-h-9 items-center rounded-md border border-line-strong bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:border-brand-300 hover:bg-brand-50"
              >
                All orders
              </Link>
            }
          />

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

          <StageTabs active={stage} hrefFor={keep} />
          <h2 className="sr-only">{STAGE_LABEL[stage]} stage</h2>

          {board ? (
            <StageBoardView board={board} canEdit={profile.role === "admin"} />
          ) : (
            <Card>
              <EmptyState title="Order not found" description="It may have been deleted." />
            </Card>
          )}
        </div>
      );
    }
  }

  /* ------------------------------------------------------------------
   * Home: every order, one after another, with its details and KPIs.
   * ---------------------------------------------------------------- */
  const summaries = await loadOrderSummaries(date);
  const io = (one(sp.io) ?? "").trim();
  const needle = io.toLowerCase();

  const visible = needle
    ? summaries.filter(
        (s) =>
          s.order.order_number.toLowerCase().includes(needle) ||
          s.order.order_name.toLowerCase().includes(needle),
      )
    : summaries;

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

      <Card>
        <CardBody className="flex flex-wrap items-end justify-between gap-4">
          <OrderSearch initial={io} />
          <DatePicker date={date} today={now.date} />
        </CardBody>
      </Card>

      {summaries.length === 0 ? (
        <Card>
          <EmptyState
            icon={ClipboardList}
            title="No orders yet"
            description="Once an admin creates an order and assigns production lines, its live status appears here."
          />
        </Card>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={SearchX}
            title={`No order matches “${io}”`}
            description="Check the IO number, or clear the search to see every order."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {visible.map((summary) => (
            <OrderSummaryCard
              key={summary.order.id}
              summary={summary}
              href={`/md?order=${summary.order.id}&stage=production${isToday ? "" : `&date=${date}`}`}
            />
          ))}
        </div>
      )}

      <p className="text-xs text-ink-muted">
        Figures are for the Production stage. Open an order to see Checking,
        Ironing and Packing.
      </p>
    </div>
  );
}
