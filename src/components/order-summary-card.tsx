import Link from "next/link";
import {
  ArrowRight,
  CircleDollarSign,
  Gauge,
  Layers,
  PackageCheck,
  Target,
  TrendingUp,
} from "lucide-react";

import { KpiCard } from "@/components/kpi-card";
import { OrderThumb } from "@/components/order-thumb";
import { StatusPill } from "@/components/status-pill";
import { Badge, Card, CardBody } from "@/components/ui/surface";
import {
  PL_LABEL,
  formatMoney,
  formatNumber,
  formatSigned,
  percent,
} from "@/lib/metrics";
import type { OrderSummary } from "@/lib/queries";
import { formatDate } from "@/lib/time";
import { ORDER_STATUS_LABEL, type OrderStatus } from "@/lib/types";

const STATUS_TONE: Record<OrderStatus, "brand" | "mint" | "clay" | "neutral"> = {
  planned: "neutral",
  in_progress: "brand",
  completed: "mint",
  on_hold: "clay",
};

/**
 * One order: its details, then the six production KPIs for the day.
 * Figures are for the Production stage, which is the headline number —
 * summing all four stages would count the same piece up to four times.
 */
export function OrderSummaryCard({
  summary,
  href,
}: {
  summary: OrderSummary;
  /** Where "Open dashboard" goes. Omit to hide the link. */
  href?: string;
}) {
  const { order, metrics, money, lineCount } = summary;
  const noTarget = metrics.plannedTotal === 0;

  return (
    <Card>
      {/* ------------------------------------------------ order details */}
      <CardBody className="flex flex-wrap items-start gap-4 border-b border-line">
        <OrderThumb src={order.image_url} alt={order.order_name} size={56} />

        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-display text-base font-semibold text-ink">
              {order.order_number}
            </span>
            <Badge tone={STATUS_TONE[order.status]}>
              {ORDER_STATUS_LABEL[order.status]}
            </Badge>
            {lineCount === 0 && <Badge tone="clay">No lines assigned</Badge>}
          </p>
          <p className="truncate text-sm text-ink-soft">{order.order_name}</p>

          <dl className="mt-2 grid grid-cols-2 gap-x-5 gap-y-1 text-xs sm:grid-cols-4">
            {[
              { label: "Colour", value: order.color || "—" },
              { label: "Style", value: order.style || "—" },
              { label: "Quantity", value: `${formatNumber(order.quantity)} pcs` },
              { label: "Delivery", value: formatDate(order.delivery_date) },
            ].map((item) => (
              <div key={item.label} className="min-w-0">
                <dt className="text-[10px] font-semibold tracking-wide text-ink-muted uppercase">
                  {item.label}
                </dt>
                <dd className="truncate font-medium text-ink">{item.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-2">
          <StatusPill status={metrics.status} />
          {href && (
            <Link
              href={href}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-600"
            >
              Open dashboard
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          )}
        </div>
      </CardBody>

      {/* -------------------------------------------------- the six KPIs */}
      <CardBody>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
          <KpiCard
            label="Target today"
            value={formatNumber(metrics.plannedTotal)}
            unit="pcs"
            icon={Target}
            accent="brand"
            hint={`${lineCount} production line${lineCount === 1 ? "" : "s"}`}
          />
          <KpiCard
            label="Actual output"
            value={formatNumber(metrics.actualTotal)}
            unit="pcs"
            icon={PackageCheck}
            accent="azure"
            progress={metrics.achievement}
            progressTone={metrics.status === "behind" ? "behind" : "ahead"}
            hint={`Plan by now: ${formatNumber(metrics.plannedToNow)} pcs`}
          />
          <KpiCard
            label="Achievement"
            value={percent(metrics.achievement)}
            icon={Gauge}
            accent="sage"
            trend={<StatusPill status={metrics.status} size="sm" />}
          />
          <KpiCard
            label="Pending quantity"
            value={formatNumber(summary.pending)}
            unit="pcs"
            icon={Layers}
            accent="clay"
            progress={order.quantity > 0 ? summary.cumulative / order.quantity : 0}
            hint={`${formatNumber(summary.cumulative)} of ${formatNumber(order.quantity)} done`}
          />
          <KpiCard
            label="Forecast at close"
            value={formatNumber(metrics.projected)}
            unit="pcs"
            icon={TrendingUp}
            accent="slate"
            hint={
              noTarget
                ? "No target set"
                : `${formatSigned(metrics.projected - metrics.plannedTotal)} pcs vs target`
            }
          />
          <KpiCard
            label="Profit / Loss"
            value={PL_LABEL[metrics.status]}
            icon={CircleDollarSign}
            accent={
              metrics.status === "ahead"
                ? "ahead"
                : metrics.status === "behind"
                  ? "loss"
                  : "neutral"
            }
            trend={
              <span className="tnum text-xs text-ink-muted">
                {formatSigned(metrics.variance)} pcs vs plan
              </span>
            }
            hint={money ? `Value ${formatMoney(money.varianceValue)}` : undefined}
          />
        </div>
      </CardBody>
    </Card>
  );
}
