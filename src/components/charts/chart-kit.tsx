"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/** Palette used across every chart, derived from the brand tokens. */
export const CHART = {
  target: "#8ABEB9",
  targetLine: "#305669",
  actual: "#305669",
  actualSoft: "#B7E5CD",
  accent: "#C1785A",
  ahead: "#4CA279",
  behind: "#C1785A",
  grid: "#DDE8EC",
  axis: "#4D6975",
};

/**
 * Chart chrome: caption, legend and a collapsible data table so the numbers
 * are reachable without reading the graphic (WCAG 1.1.1 / 1.4.1).
 */
export function ChartFrame({
  title,
  caption,
  legend,
  table,
  height = 260,
  className,
  children,
}: {
  title: string;
  caption?: string;
  legend?: React.ReactNode;
  table?: React.ReactNode;
  height?: number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <figure className={cn("m-0", className)}>
      {legend && <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1.5">{legend}</div>}
      <div style={{ height }} className="w-full" role="img" aria-label={`${title}. ${caption ?? ""}`}>
        {children}
      </div>
      {caption && (
        <figcaption className="mt-2 text-xs text-ink-muted">{caption}</figcaption>
      )}
      {table && (
        <details className="mt-2 group">
          <summary className="inline-flex min-h-9 items-center text-xs font-medium text-brand-600 hover:text-brand-700">
            View data table
          </summary>
          <div className="scrollbar-thin mt-2 overflow-x-auto">{table}</div>
        </details>
      )}
    </figure>
  );
}

export function LegendSwatch({
  color,
  label,
  shape = "square",
}: {
  color: string;
  label: string;
  shape?: "square" | "line";
}) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-ink-soft">
      <span
        aria-hidden
        className={shape === "line" ? "h-0.5 w-4 rounded-full" : "size-2.5 rounded-[2px]"}
        style={{ backgroundColor: color }}
      />
      {label}
    </span>
  );
}

type TooltipRow = { name: string; value: number | null; color: string };

export function ChartTooltip({
  active,
  label,
  rows,
}: {
  active?: boolean;
  label?: React.ReactNode;
  rows: TooltipRow[];
}) {
  if (!active) return null;
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2 text-xs shadow-pop">
      <p className="mb-1 font-semibold text-ink">{label}</p>
      <ul className="space-y-0.5">
        {rows.map((row) => (
          <li key={row.name} className="flex items-center gap-2 whitespace-nowrap">
            <span
              aria-hidden
              className="size-2 rounded-[2px]"
              style={{ backgroundColor: row.color }}
            />
            <span className="text-ink-muted">{row.name}</span>
            <span className="tnum ml-auto font-semibold text-ink">
              {row.value === null ? "—" : row.value.toLocaleString("en-IN")}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const axisProps = {
  stroke: CHART.axis,
  tick: { fill: CHART.axis, fontSize: 11 },
  tickLine: false,
  axisLine: { stroke: CHART.grid },
} as const;
