import * as React from "react";

import { ProgressBar } from "@/components/ui/surface";
import { cn } from "@/lib/utils";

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
  accent?: "neutral" | "ahead" | "behind" | "brand";
  className?: string;
}) {
  const accentBar = {
    neutral: "before:bg-line-strong",
    brand: "before:bg-brand-500",
    ahead: "before:bg-mint-500",
    behind: "before:bg-clay-500",
  }[accent];

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[10px] border border-line bg-surface p-3.5 shadow-card sm:p-4",
        "before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:content-['']",
        accentBar,
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
          {label}
        </p>
        {Icon && <Icon className="size-4 shrink-0 text-brand-300" aria-hidden />}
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
