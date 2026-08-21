import * as React from "react";

import { StatusPill } from "@/components/status-pill";
import { formatNumber, percent, type PerformanceStatus } from "@/lib/metrics";
import { cn } from "@/lib/utils";

const STATUS_COLOR: Record<PerformanceStatus, string> = {
  ahead: "#4CA279",
  ontrack: "#305669",
  behind: "#C1785A",
  idle: "#C6D7DE",
};

/**
 * Single headline KPI against its target. The figure and the target are
 * printed next to the arc, so the gauge never carries meaning on its own.
 */
export function AchievementGauge({
  achievement,
  status,
  actual,
  target,
  size = 168,
}: {
  achievement: number;
  status: PerformanceStatus;
  actual: number;
  target: number;
  size?: number;
}) {
  const pct = Math.max(0, Math.min(1.25, Number.isFinite(achievement) ? achievement : 0));
  const stroke = 14;
  const radius = (size - stroke) / 2;
  // 240° sweep, opening at the bottom.
  const circumference = 2 * Math.PI * radius;
  const arcFraction = 240 / 360;
  const arcLength = circumference * arcFraction;
  const filled = Math.min(pct, 1.25) / 1.25;

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size * 0.78 }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="absolute top-0 left-0"
          aria-hidden
        >
          <g transform={`rotate(150 ${size / 2} ${size / 2})`}>
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="#E8F0F3"
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={`${arcLength} ${circumference}`}
            />
            {/* 100% target marker on the arc */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="#305669"
              strokeWidth={stroke}
              strokeDasharray={`2 ${circumference}`}
              strokeDashoffset={-(arcLength * (1 / 1.25))}
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={STATUS_COLOR[status]}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={`${arcLength * filled} ${circumference}`}
            />
          </g>
        </svg>

        <div className="absolute inset-x-0 top-[34%] flex flex-col items-center">
          <span className="tnum font-display text-[30px] leading-none font-semibold text-ink">
            {percent(achievement)}
          </span>
          <span className="mt-1 text-[11px] font-medium tracking-wide text-ink-muted uppercase">
            of target
          </span>
        </div>
      </div>

      <StatusPill status={status} className="-mt-1" />

      <p className="tnum mt-2.5 text-center text-xs text-ink-muted">
        <span className="font-semibold text-ink">{formatNumber(actual)}</span> produced
        {" · target "}
        <span className="font-semibold text-ink">{formatNumber(target)}</span>
      </p>
    </div>
  );
}

export type BulletRow = {
  id: string;
  label: string;
  sublabel?: string;
  actual: number;
  /** Where the plan says we should be right now */
  targetToNow: number;
  /** Full-day plan */
  targetTotal: number;
  status: PerformanceStatus;
};

/**
 * Bullet chart grid — the compact way to compare many lines against their
 * targets at once. Ranges and markers are labelled in the table beside them.
 */
export function BulletChart({ rows }: { rows: BulletRow[] }) {
  const scale = Math.max(
    1,
    ...rows.map((r) => Math.max(r.actual, r.targetTotal, r.targetToNow)),
  );
  const pos = (value: number) => `${Math.min(100, (value / scale) * 100)}%`;

  return (
    <ul className="space-y-3.5">
      {rows.map((row) => (
        <li key={row.id}>
          <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-ink">{row.label}</p>
              {row.sublabel && (
                <p className="truncate text-xs text-ink-muted">{row.sublabel}</p>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <span className="tnum text-sm">
                <span className="font-semibold text-ink">{formatNumber(row.actual)}</span>
                <span className="text-ink-muted"> / {formatNumber(row.targetTotal)}</span>
              </span>
              <StatusPill status={row.status} size="sm" />
            </div>
          </div>

          <div className="relative h-4 w-full overflow-hidden rounded-[3px] bg-brand-50">
            {/* Qualitative range up to the full-day plan */}
            <div
              className="absolute inset-y-0 left-0 bg-sage-100"
              style={{ width: pos(row.targetTotal) }}
              aria-hidden
            />
            {/* Actual output */}
            <div
              className={cn(
                "absolute inset-y-[4px] left-0 rounded-[2px]",
                row.status === "ahead"
                  ? "bg-mint-600"
                  : row.status === "behind"
                    ? "bg-clay-500"
                    : "bg-brand-500",
              )}
              style={{ width: pos(row.actual) }}
              aria-hidden
            />
            {/* Where the plan says we should be by now */}
            <div
              className="absolute inset-y-0 w-[2px] bg-brand-800"
              style={{ left: pos(row.targetToNow) }}
              aria-hidden
              title="Planned to now"
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function BulletLegend() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-soft">
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden className="h-2.5 w-4 rounded-[2px] bg-brand-500" />
        Actual output
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden className="h-2.5 w-4 rounded-[2px] bg-sage-100" />
        Full-day plan
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden className="h-3.5 w-[2px] bg-brand-800" />
        Planned by now
      </span>
    </div>
  );
}
