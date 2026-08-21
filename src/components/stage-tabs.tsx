import Link from "next/link";
import { CheckCheck, Package, Scissors, Wind } from "lucide-react";

import { STAGES, STAGE_LABEL, type ProductionStage } from "@/lib/types";
import { cn } from "@/lib/utils";

export const STAGE_ICON: Record<
  ProductionStage,
  React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>
> = {
  production: Scissors,
  checking: CheckCheck,
  ironing: Wind,
  packing: Package,
};

/**
 * Stage switcher. Renders as links so each stage is deep-linkable and the
 * browser's back button behaves the way people expect.
 */
export function StageTabs({
  active,
  hrefFor,
  badges,
}: {
  active: ProductionStage;
  hrefFor: (stage: ProductionStage) => string;
  badges?: Partial<Record<ProductionStage, string>>;
}) {
  return (
    <div
      role="tablist"
      aria-label="Production stage"
      className="scrollbar-thin -mx-1 flex gap-1 overflow-x-auto px-1 pb-1"
    >
      {STAGES.map((stage) => {
        const Icon = STAGE_ICON[stage];
        const isActive = stage === active;
        return (
          <Link
            key={stage}
            href={hrefFor(stage)}
            role="tab"
            aria-selected={isActive}
            scroll={false}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md border px-3.5 text-sm font-medium transition-colors duration-200",
              isActive
                ? "border-brand-500 bg-brand-500 text-white"
                : "border-line bg-surface text-ink-soft hover:border-brand-300 hover:bg-brand-50 hover:text-brand-600",
            )}
          >
            <Icon
              className={cn("size-4", isActive ? "text-mint-200" : "text-brand-300")}
              aria-hidden
            />
            {STAGE_LABEL[stage]}
            {badges?.[stage] && (
              <span
                className={cn(
                  "tnum rounded px-1.5 py-0.5 text-[11px] font-semibold",
                  isActive ? "bg-brand-700 text-white" : "bg-brand-50 text-brand-600",
                )}
              >
                {badges[stage]}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );
}
