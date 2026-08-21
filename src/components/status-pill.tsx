import * as React from "react";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";

import { PL_LABEL, STATUS_LABEL, type PerformanceStatus } from "@/lib/metrics";
import { cn } from "@/lib/utils";

const STYLES: Record<PerformanceStatus, string> = {
  ahead: "bg-mint-50 text-mint-700 border-mint-200",
  ontrack: "bg-brand-50 text-brand-700 border-brand-200",
  behind: "bg-clay-50 text-clay-700 border-clay-300",
  idle: "bg-surface-muted text-ink-muted border-line-strong",
};

const ICONS: Record<PerformanceStatus, React.ComponentType<{ className?: string }>> = {
  ahead: TrendingUp,
  ontrack: Minus,
  behind: TrendingDown,
  idle: Minus,
};

/**
 * Status is carried by an icon *and* a word, never by colour alone —
 * required for colour-blind users and for greyscale printouts.
 */
export function StatusPill({
  status,
  mode = "performance",
  size = "md",
  className,
}: {
  status: PerformanceStatus;
  mode?: "performance" | "profit";
  size?: "sm" | "md";
  className?: string;
}) {
  const Icon = ICONS[status];
  const label = mode === "profit" ? PL_LABEL[status] : STATUS_LABEL[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border font-semibold whitespace-nowrap",
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs",
        STYLES[status],
        className,
      )}
    >
      <Icon className={size === "sm" ? "size-3" : "size-3.5"} aria-hidden />
      {label}
    </span>
  );
}

export function statusTextClass(status: PerformanceStatus): string {
  return {
    ahead: "text-mint-700",
    ontrack: "text-brand-600",
    behind: "text-clay-700",
    idle: "text-ink-muted",
  }[status];
}
