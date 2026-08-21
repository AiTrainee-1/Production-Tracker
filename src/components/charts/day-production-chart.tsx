"use client";

import {
  Bar,
  CartesianGrid,
  ComposedChart,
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
import { Td, Th } from "@/components/ui/surface";
import { formatClock } from "@/lib/time";
import type { TimelinePoint } from "@/lib/metrics";

type Point = {
  slot: string;
  full: string;
  target: number;
  actual: number | null;
  cumulativeTarget: number;
  cumulativeActual: number | null;
};

/**
 * Planned vs actual per hour/shift (bars) with the cumulative plan and
 * cumulative output overlaid as lines — the MD's "are we on track" view.
 */
export function DayProductionChart({
  timeline,
  height = 300,
}: {
  timeline: TimelinePoint[];
  height?: number;
}) {
  const data: Point[] = timeline.map((p) => ({
    slot: formatClock(p.start).replace(":00", ""),
    full: `${formatClock(p.start)} – ${formatClock(p.end)}`,
    target: p.target,
    actual: p.actual,
    cumulativeTarget: p.cumulativeTarget,
    cumulativeActual: p.cumulativeActual,
  }));

  return (
    <ChartFrame
      title="Planned versus actual production through the day"
      caption="Bars compare each slot's plan with what was produced. Lines show the running totals."
      height={height}
      legend={
        <>
          <LegendSwatch color={CHART.target} label="Planned (slot)" />
          <LegendSwatch color={CHART.actual} label="Actual (slot)" />
          <LegendSwatch color={CHART.accent} label="Cumulative actual" shape="line" />
          <LegendSwatch color={CHART.axis} label="Cumulative plan" shape="line" />
        </>
      }
      table={
        <table className="w-full min-w-[520px] text-xs">
          <thead>
            <tr>
              <Th>Slot</Th>
              <Th className="text-right">Planned</Th>
              <Th className="text-right">Actual</Th>
              <Th className="text-right">Cum. plan</Th>
              <Th className="text-right">Cum. actual</Th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr key={row.full}>
                <Td className="whitespace-nowrap">{row.full}</Td>
                <Td className="tnum text-right">{row.target}</Td>
                <Td className="tnum text-right">{row.actual ?? "—"}</Td>
                <Td className="tnum text-right">{row.cumulativeTarget}</Td>
                <Td className="tnum text-right">{row.cumulativeActual ?? "—"}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid stroke={CHART.grid} vertical={false} />
          <XAxis dataKey="slot" interval="preserveStartEnd" {...axisProps} />
          <YAxis yAxisId="slot" {...axisProps} />
          <YAxis yAxisId="cum" orientation="right" {...axisProps} width={44} />
          <Tooltip
            cursor={{ fill: "rgba(48,86,105,0.06)" }}
            content={({ active, payload }) => (
              <ChartTooltip
                active={active}
                label={payload?.[0]?.payload?.full}
                rows={[
                  { name: "Planned", value: payload?.[0]?.payload?.target ?? 0, color: CHART.target },
                  { name: "Actual", value: payload?.[0]?.payload?.actual ?? null, color: CHART.actual },
                  {
                    name: "Cumulative plan",
                    value: payload?.[0]?.payload?.cumulativeTarget ?? 0,
                    color: CHART.axis,
                  },
                  {
                    name: "Cumulative actual",
                    value: payload?.[0]?.payload?.cumulativeActual ?? null,
                    color: CHART.accent,
                  },
                ]}
              />
            )}
          />
          <Bar yAxisId="slot" dataKey="target" fill={CHART.target} radius={[3, 3, 0, 0]} maxBarSize={26} />
          <Bar yAxisId="slot" dataKey="actual" fill={CHART.actual} radius={[3, 3, 0, 0]} maxBarSize={26} />
          <Line
            yAxisId="cum"
            type="monotone"
            dataKey="cumulativeTarget"
            stroke={CHART.axis}
            strokeWidth={1.5}
            strokeDasharray="4 3"
            dot={false}
          />
          <Line
            yAxisId="cum"
            type="monotone"
            dataKey="cumulativeActual"
            stroke={CHART.accent}
            strokeWidth={2.5}
            dot={{ r: 2.5, fill: CHART.accent, strokeWidth: 0 }}
            connectNulls={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
