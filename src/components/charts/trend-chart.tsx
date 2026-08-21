"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  CHART,
  ChartFrame,
  ChartTooltip,
  LegendSwatch,
  axisProps,
} from "@/components/charts/chart-kit";
import { formatDate } from "@/lib/time";

/** Day-by-day plan versus output for the last two weeks. */
export function TrendChart({
  history,
  height = 220,
}: {
  history: Array<{ date: string; target: number; actual: number }>;
  height?: number;
}) {
  const data = history.map((d) => ({
    ...d,
    short: formatDate(d.date).slice(0, 6),
    full: formatDate(d.date),
  }));

  return (
    <ChartFrame
      title="Daily target versus output"
      caption="Each point is one working day's total across every line in this stage."
      height={height}
      legend={
        <>
          <LegendSwatch color={CHART.actualSoft} label="Actual output" />
          <LegendSwatch color={CHART.targetLine} label="Daily target" shape="line" />
        </>
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <defs>
            <linearGradient id="ptActualFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={CHART.actualSoft} stopOpacity={0.85} />
              <stop offset="100%" stopColor={CHART.actualSoft} stopOpacity={0.15} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={CHART.grid} vertical={false} />
          <XAxis dataKey="short" {...axisProps} />
          <YAxis {...axisProps} />
          <Tooltip
            content={({ active, payload }) => (
              <ChartTooltip
                active={active}
                label={payload?.[0]?.payload?.full}
                rows={[
                  { name: "Target", value: payload?.[0]?.payload?.target ?? 0, color: CHART.targetLine },
                  { name: "Actual", value: payload?.[0]?.payload?.actual ?? 0, color: CHART.actual },
                ]}
              />
            )}
          />
          <Area
            type="monotone"
            dataKey="actual"
            stroke={CHART.actual}
            strokeWidth={2}
            fill="url(#ptActualFill)"
          />
          <Line
            type="monotone"
            dataKey="target"
            stroke={CHART.targetLine}
            strokeWidth={1.5}
            strokeDasharray="4 3"
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
