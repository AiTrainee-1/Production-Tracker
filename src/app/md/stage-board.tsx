import Link from "next/link";
import {
  Activity,
  BarChart3,
  CircleDollarSign,
  Clock,
  Factory,
  Gauge,
  Layers,
  PackageCheck,
  Target,
  TrendingUp,
} from "lucide-react";

import { DayProductionChart } from "@/components/charts/day-production-chart";
import {
  AchievementGauge,
  BulletChart,
  BulletLegend,
  type BulletRow,
} from "@/components/charts/kpi-visuals";
import { TrendChart } from "@/components/charts/trend-chart";
import { KpiCard } from "@/components/kpi-card";
import { StatusPill, statusTextClass } from "@/components/status-pill";
import {
  Alert,
  Badge,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  ProgressBar,
  TableWrap,
  Td,
  Th,
} from "@/components/ui/surface";
import {
  PL_LABEL,
  formatMoney,
  formatNumber,
  formatSigned,
  percent,
} from "@/lib/metrics";
import type { StageBoard } from "@/lib/queries";
import { formatClock, formatRange } from "@/lib/time";
import { STAGE_LABEL } from "@/lib/types";

function VarianceText({ value }: { value: number }) {
  const rounded = Math.round(value);
  const tone =
    rounded > 0 ? "text-mint-700" : rounded < 0 ? "text-clay-700" : "text-ink-muted";
  return (
    <span className={`tnum font-semibold ${tone}`}>
      {formatSigned(rounded)}
    </span>
  );
}

export function StageBoardView({
  board,
  canEdit = false,
}: {
  board: StageBoard;
  canEdit?: boolean;
}) {
  const { totals, order, stage } = board;
  const stageLabel = STAGE_LABEL[stage];

  if (board.lines.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={Factory}
          title={`No lines assigned to ${stageLabel.toLowerCase()}`}
          description={`Order ${order.order_number} has no ${stageLabel.toLowerCase()} lines yet, so there is nothing to track for this stage.`}
        />
      </Card>
    );
  }

  const noPlan = totals.plannedTotal === 0;
  const orderProgress = order.quantity > 0 ? board.cumulative / order.quantity : 0;

  const bulletRows: BulletRow[] = board.lines.map((l) => ({
    id: l.assignment.id,
    label: `${l.line?.code} — ${l.line?.name}`,
    sublabel:
      l.assignment.method === "hourly"
        ? `Hourly · ${formatRange(l.assignment.work_start, l.assignment.work_end)}`
        : "Shift-based",
    actual: l.metrics.actualTotal,
    targetToNow: l.metrics.plannedToNow,
    targetTotal: l.metrics.plannedTotal,
    status: l.metrics.status,
  }));

  return (
    <div className="space-y-4">
      {noPlan && (
        <Alert tone="warning" title={`No plan set for ${stageLabel.toLowerCase()} today`}>
          The line in-charge has not entered a target for this date, so
          performance and profit/loss cannot be calculated yet.
        </Alert>
      )}

      {/* ------------------------------------------------------------ KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <KpiCard
          label="Target today"
          value={formatNumber(totals.plannedTotal)}
          unit="pcs"
          icon={Target}
          accent="brand"
          hint={`${board.lines.length} line${board.lines.length === 1 ? "" : "s"} · ${stageLabel.toLowerCase()}`}
        />
        <KpiCard
          label="Actual output"
          value={formatNumber(totals.actualTotal)}
          unit="pcs"
          icon={PackageCheck}
          accent={totals.status === "behind" ? "behind" : "ahead"}
          progress={totals.achievement}
          progressTone={totals.status === "behind" ? "behind" : "ahead"}
          hint={`Plan by now: ${formatNumber(totals.plannedToNow)} pcs`}
        />
        <KpiCard
          label="Achievement"
          value={percent(totals.achievement)}
          icon={Gauge}
          accent="neutral"
          trend={<StatusPill status={totals.status} size="sm" />}
        />
        <KpiCard
          label="Pending quantity"
          value={formatNumber(board.pending)}
          unit="pcs"
          icon={Layers}
          accent="neutral"
          progress={orderProgress}
          hint={`${formatNumber(board.cumulative)} of ${formatNumber(order.quantity)} done`}
        />
        <KpiCard
          label="Forecast at close"
          value={formatNumber(totals.projected)}
          unit="pcs"
          icon={TrendingUp}
          accent={totals.projected >= totals.plannedTotal ? "ahead" : "behind"}
          hint={
            noPlan
              ? "Set a plan to compare"
              : `${formatSigned(totals.projected - totals.plannedTotal)} pcs vs target`
          }
        />
        <KpiCard
          label="Profit / Loss"
          value={PL_LABEL[totals.status]}
          icon={CircleDollarSign}
          accent={
            totals.status === "ahead"
              ? "ahead"
              : totals.status === "behind"
                ? "behind"
                : "neutral"
          }
          trend={
            <span className="tnum text-xs">
              <VarianceText value={totals.variance} /> pcs vs plan
            </span>
          }
          hint={
            board.money
              ? `Value ${formatMoney(board.money.varianceValue)}`
              : "Add a rate per piece to see value"
          }
        />
      </div>

      {/* -------------------------------------------- main visualisation */}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader
            title="Production through the day"
            description="Planned versus actual for every hour or shift, with running totals."
            icon={BarChart3}
          />
          <CardBody>
            {board.timeline.length === 0 ? (
              <EmptyState
                icon={Clock}
                title="No time slots configured"
                description="Check the assignment's working hours or shift set."
              />
            ) : (
              <DayProductionChart timeline={board.timeline} />
            )}
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Target achievement" icon={Gauge} />
            <CardBody className="flex justify-center">
              <AchievementGauge
                achievement={totals.achievement}
                status={totals.status}
                actual={totals.actualTotal}
                target={totals.plannedTotal}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Performance detail" icon={Activity} />
            <CardBody>
              <dl className="space-y-2.5 text-sm">
                {[
                  {
                    label: "Planned by now",
                    value: `${formatNumber(totals.plannedToNow)} pcs`,
                  },
                  {
                    label: "Gap against plan",
                    value: <VarianceText value={totals.variance} />,
                  },
                  {
                    label: "Current pace",
                    value: (
                      <span className={statusTextClass(totals.status)}>
                        {noPlan ? "—" : percent(totals.pace)}
                      </span>
                    ),
                  },
                  {
                    label: "Running rate",
                    value: `${formatNumber(totals.ratePerHour)} pcs/hr`,
                  },
                  {
                    label: "Slots recorded",
                    value: `${totals.filledSlots} of ${totals.totalSlots}`,
                  },
                  {
                    label: "Rejected pieces",
                    value: formatNumber(totals.rejectedTotal),
                  },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-3 border-b border-line pb-2 last:border-0 last:pb-0"
                  >
                    <dt className="text-ink-muted">{row.label}</dt>
                    <dd className="tnum font-semibold text-ink">{row.value}</dd>
                  </div>
                ))}
              </dl>

              {board.money && (
                <div className="mt-3 rounded-md border border-line bg-surface-muted p-3">
                  <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
                    Value produced
                  </p>
                  <p className="tnum font-display text-xl font-semibold text-ink">
                    {formatMoney(board.money.revenue)}
                  </p>
                  <p className="tnum mt-0.5 text-xs text-ink-muted">
                    {formatMoney(board.money.varianceValue)} against plan
                  </p>
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      {/* ------------------------------------------ line-wise performance */}
      <Card>
        <CardHeader
          title="Line-wise performance"
          description="Each line's output against its full-day plan and where it should be right now."
          icon={Factory}
        />
        <CardBody>
          <BulletChart rows={bulletRows} />
          <div className="mt-4 border-t border-line pt-3">
            <BulletLegend />
          </div>
        </CardBody>

        <TableWrap>
          <thead>
            <tr>
              <Th>Line</Th>
              <Th>Input</Th>
              <Th className="text-right">Target</Th>
              <Th className="text-right">Plan by now</Th>
              <Th className="text-right">Actual</Th>
              <Th className="text-right">Gap</Th>
              <Th className="text-right">Rate/hr</Th>
              <Th className="text-right">Forecast</Th>
              <Th>Status</Th>
            </tr>
          </thead>
          <tbody>
            {board.lines.map((l) => (
              <tr key={l.assignment.id} className="transition-colors hover:bg-brand-50/60">
                <Td>
                  <span className="font-medium text-ink">{l.line?.code}</span>
                  <span className="block text-xs text-ink-muted">{l.line?.name}</span>
                </Td>
                <Td>
                  <Badge tone={l.assignment.method === "hourly" ? "brand" : "sage"}>
                    {l.assignment.method === "hourly" ? "Hourly" : "Shift"}
                  </Badge>
                </Td>
                <Td className="tnum text-right">{formatNumber(l.metrics.plannedTotal)}</Td>
                <Td className="tnum text-right text-ink-muted">
                  {formatNumber(l.metrics.plannedToNow)}
                </Td>
                <Td className="tnum text-right font-semibold">
                  {formatNumber(l.metrics.actualTotal)}
                </Td>
                <Td className="text-right">
                  <VarianceText value={l.metrics.variance} />
                </Td>
                <Td className="tnum text-right">{formatNumber(l.metrics.ratePerHour)}</Td>
                <Td className="tnum text-right">{formatNumber(l.metrics.projected)}</Td>
                <Td>
                  <StatusPill status={l.metrics.status} size="sm" />
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      </Card>

      {/* -------------------------------------------- slot-by-slot detail */}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Slot-by-slot output"
            description="What was planned and what came off the line, hour by hour."
            icon={Clock}
          />
          <TableWrap>
            <thead>
              <tr>
                <Th>Time</Th>
                <Th className="text-right">Planned</Th>
                <Th className="text-right">Actual</Th>
                <Th className="text-right">Gap</Th>
                <Th className="text-right">Cumulative</Th>
              </tr>
            </thead>
            <tbody>
              {board.timeline.map((point) => (
                <tr key={point.key}>
                  <Td className="whitespace-nowrap">
                    {formatClock(point.start)}
                    <span className="text-ink-muted"> – {formatClock(point.end)}</span>
                  </Td>
                  <Td className="tnum text-right">{formatNumber(point.target)}</Td>
                  <Td className="tnum text-right font-semibold">
                    {point.actual === null ? (
                      <span className="text-ink-muted">—</span>
                    ) : (
                      formatNumber(point.actual)
                    )}
                  </Td>
                  <Td className="text-right">
                    {point.actual === null ? (
                      <span className="text-ink-muted">—</span>
                    ) : (
                      <VarianceText value={point.actual - point.target} />
                    )}
                  </Td>
                  <Td className="tnum text-right text-ink-muted">
                    {point.cumulativeActual === null
                      ? "—"
                      : `${formatNumber(point.cumulativeActual)} / ${formatNumber(point.cumulativeTarget)}`}
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Order progress"
              description={`Total ${stageLabel.toLowerCase()} output against the order quantity.`}
              icon={Layers}
            />
            <CardBody>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="tnum font-display text-3xl font-semibold text-ink">
                    {formatNumber(board.cumulative)}
                  </p>
                  <p className="text-xs text-ink-muted">
                    of {formatNumber(order.quantity)} pcs
                  </p>
                </div>
                <p className="tnum font-display text-2xl font-semibold text-brand-500">
                  {percent(orderProgress)}
                </p>
              </div>
              <ProgressBar
                value={orderProgress}
                className="mt-3 h-2.5"
                label={`${order.order_number} ${stageLabel} progress`}
              />
              <p className="mt-2.5 text-sm text-ink-soft">
                <span className="tnum font-semibold text-ink">
                  {formatNumber(board.pending)}
                </span>{" "}
                pieces still pending at this stage.
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Recent days"
              description="Daily target versus output over the last two weeks."
              icon={BarChart3}
            />
            <CardBody>
              {board.history.length === 0 ? (
                <EmptyState
                  icon={BarChart3}
                  title="No history yet"
                  description="Once a few days are recorded the trend appears here."
                />
              ) : (
                <TrendChart history={board.history} />
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      {canEdit && (
        <p className="text-xs text-ink-muted">
          Need to change targets or input method?{" "}
          <Link
            href={`/admin/orders/${order.id}?stage=${stage}`}
            className="font-medium underline"
          >
            Open this order in Admin
          </Link>
          .
        </p>
      )}
    </div>
  );
}
