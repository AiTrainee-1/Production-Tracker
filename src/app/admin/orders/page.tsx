import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList, Plus } from "lucide-react";

import { OrderThumb } from "@/components/order-thumb";
import { Button } from "@/components/ui/primitives";
import {
  Badge,
  Card,
  EmptyState,
  PageHead,
  ProgressBar,
  TableWrap,
  Td,
  Th,
} from "@/components/ui/surface";
import { fetchOrders } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/time";
import { formatNumber } from "@/lib/metrics";
import {
  ORDER_STATUS_LABEL,
  STAGE_LABEL,
  type OrderStatus,
  type ProductionStage,
} from "@/lib/types";

export const metadata: Metadata = { title: "Orders" };

const STATUS_TONE: Record<OrderStatus, "brand" | "mint" | "clay" | "neutral"> = {
  planned: "neutral",
  in_progress: "brand",
  completed: "mint",
  on_hold: "clay",
};

export default async function AdminOrdersPage() {
  const supabase = await createClient();
  const orders = await fetchOrders();

  const { data: assignments } = await supabase
    .from("order_assignments")
    .select("order_id, stage, line:production_lines(code)");

  const byOrder = new Map<string, Array<{ stage: ProductionStage; code: string }>>();
  for (const row of (assignments as unknown as Array<{
    order_id: string;
    stage: ProductionStage;
    line: { code: string } | null;
  }>) ?? []) {
    const list = byOrder.get(row.order_id) ?? [];
    if (row.line) list.push({ stage: row.stage, code: row.line.code });
    byOrder.set(row.order_id, list);
  }

  const { data: produced } = await supabase
    .from("production_entries")
    .select("qty, assignment:order_assignments(order_id, stage)");

  const producedByOrder = new Map<string, number>();
  for (const row of (produced as unknown as Array<{
    qty: number;
    assignment: { order_id: string; stage: ProductionStage } | null;
  }>) ?? []) {
    // Stitching output is what the "how much is made" column reports on.
    if (row.assignment?.stage !== "production") continue;
    producedByOrder.set(
      row.assignment.order_id,
      (producedByOrder.get(row.assignment.order_id) ?? 0) + (row.qty ?? 0),
    );
  }

  return (
    <div className="space-y-5">
      <PageHead
        title="Orders"
        description="Every order in the system, with the lines assigned to each stage."
        action={
          <Link href="/admin/orders/new">
            <Button size="md">
              <Plus className="size-4" aria-hidden />
              New order
            </Button>
          </Link>
        }
      />

      <Card>
        {orders.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No orders yet"
            description="Create your first order to start assigning lines and tracking output."
            action={
              <Link href="/admin/orders/new">
                <Button>
                  <Plus className="size-4" aria-hidden />
                  New order
                </Button>
              </Link>
            }
          />
        ) : (
          <TableWrap>
            <thead>
              <tr>
                <Th>Order</Th>
                <Th>Colour / Style</Th>
                <Th className="text-right">Quantity</Th>
                <Th>Stitching progress</Th>
                <Th>Lines</Th>
                <Th>Delivery</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const lines = byOrder.get(order.id) ?? [];
                const done = producedByOrder.get(order.id) ?? 0;
                const ratio = order.quantity > 0 ? done / order.quantity : 0;

                return (
                  <tr key={order.id} className="transition-colors hover:bg-brand-50/60">
                    <Td>
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="flex items-center gap-3 rounded-md"
                      >
                        <OrderThumb src={order.image_url} alt="" />
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-ink">
                            {order.order_number}
                          </span>
                          <span className="block truncate text-xs text-ink-muted">
                            {order.order_name}
                          </span>
                        </span>
                      </Link>
                    </Td>
                    <Td className="text-xs text-ink-soft">
                      <span className="block">{order.color || "—"}</span>
                      <span className="block text-ink-muted">{order.style || "—"}</span>
                    </Td>
                    <Td className="tnum text-right font-medium">
                      {formatNumber(order.quantity)}
                    </Td>
                    <Td className="min-w-[150px]">
                      <span className="tnum mb-1 block text-xs text-ink-soft">
                        {formatNumber(done)} pcs · {Math.round(ratio * 100)}%
                      </span>
                      <ProgressBar value={ratio} label={`${order.order_number} progress`} />
                    </Td>
                    <Td>
                      {lines.length === 0 ? (
                        <span className="text-xs text-ink-muted">Not assigned</span>
                      ) : (
                        <span className="flex flex-wrap gap-1">
                          {lines.slice(0, 4).map((l, i) => (
                            <Badge key={`${l.code}-${l.stage}-${i}`} tone="brand">
                              {l.code}
                              <span className="text-brand-400">
                                {STAGE_LABEL[l.stage].slice(0, 4)}
                              </span>
                            </Badge>
                          ))}
                          {lines.length > 4 && (
                            <Badge>+{lines.length - 4}</Badge>
                          )}
                        </span>
                      )}
                    </Td>
                    <Td className="text-xs whitespace-nowrap text-ink-soft">
                      {formatDate(order.delivery_date)}
                    </Td>
                    <Td>
                      <Badge tone={STATUS_TONE[order.status]}>
                        {ORDER_STATUS_LABEL[order.status]}
                      </Badge>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        )}
      </Card>
    </div>
  );
}

export const dynamic = "force-dynamic";
