import * as React from "react";

import { ProgressBar } from "@/components/ui/surface";
import { cn } from "@/lib/utils";

/**
 * Card tones.
 *
 * The first four are *identity* colours — they exist so a row of six KPIs can
 * be told apart at a glance, and carry no meaning beyond "this is that card".
 * `ahead` / `behind` / `neutral` are status tones, used where the card's whole
 * point is the status. Status is always also spelled out in words inside the
 * card, so colour is never the only carrier.
 */
export type KpiTone =
  | "brand"
  | "azure"
  | "sage"
  | "clay"
  | "mint"
  | "slate"
  | "neutral"
  | "ahead"
  | "behind"
  | "loss";

const TONES: Record<KpiTone, { rail: string; border: string; chip: string }> = {
  brand: {
    rail: "before:bg-brand-500",
    border: "border-brand-200",
    chip: "bg-brand-50 text-brand-600",
  },
  azure: {
    rail: "before:bg-azure-400",
    border: "border-azure-200",
    chip: "bg-azure-50 text-azure-600",
  },
  sage: {
    rail: "before:bg-sage-500",
    border: "border-sage-200",
    chip: "bg-sage-50 text-sage-700",
  },
  clay: {
    rail: "before:bg-clay-500",
    border: "border-clay-200",
    chip: "bg-clay-50 text-clay-700",
  },
  mint: {
    rail: "before:bg-mint-600",
    border: "border-mint-200",
    chip: "bg-mint-50 text-mint-700",
  },
  slate: {
    rail: "before:bg-brand-800",
    border: "border-brand-200",
    chip: "bg-brand-50 text-brand-800",
  },
  neutral: {
    rail: "before:bg-line-strong",
    border: "border-line",
    chip: "bg-surface-muted text-ink-muted",
  },
  ahead: {
    rail: "before:bg-mint-600",
    border: "border-mint-200",
    chip: "bg-mint-50 text-mint-700",
  },
  behind: {
    rail: "before:bg-clay-500",
    border: "border-clay-300",
    chip: "bg-clay-50 text-clay-700",
  },
  // Loss gets red rather than the terracotta used for Pending, so the two
  // never read as the same card in a row of six.
  loss: {
    rail: "before:bg-danger",
    border: "border-danger/30",
    chip: "bg-danger-soft text-danger",
  },
};

export function KpiCard({
  label,
  value,
  unit,
  hint,
  icon: Icon,
  progress,
  progressTone = "brand",
  trend,
  accent = "neutral",
  className,
}: {
  label: string;
  value: React.ReactNode;
  unit?: string;
  hint?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  progress?: number;
  progressTone?: "brand" | "ahead" | "behind";
  trend?: React.ReactNode;
  accent?: KpiTone;
  className?: string;
}) {
  const tone = TONES[accent];

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[10px] border bg-surface p-3.5 shadow-card sm:p-4",
        "before:absolute before:inset-y-0 before:left-0 before:w-1 before:content-['']",
        tone.border,
        tone.rail,
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
          {label}
        </p>
        {Icon && (
          <span
            className={cn(
              "flex size-7 shrink-0 items-center justify-center rounded-md",
              tone.chip,
            )}
          >
            <Icon className="size-4" aria-hidden />
          </span>
        )}
      </div>

      <p className="tnum mt-2 font-display text-2xl leading-none font-semibold text-ink sm:text-[28px]">
        {value}
        {unit && (
          <span className="ml-1 text-sm font-medium text-ink-muted">{unit}</span>
        )}
      </p>

      {trend && <div className="mt-1.5">{trend}</div>}

      {typeof progress === "number" && (
        <ProgressBar
          value={progress}
          tone={progressTone}
          className="mt-3"
          label={`${label} progress`}
        />
      )}

      {hint && <p className="mt-2 text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}
