import * as React from "react";

import { APP_NAME, COMPANY_NAME, LOGO_SRC } from "@/lib/brand";
import { cn } from "@/lib/utils";

/**
 * The company mark. The artwork has a transparent background, so it sits
 * directly on whatever surface it is placed on — never wrap it in a plate.
 */
export function BrandLogo({
  className,
  size = 32,
  priority = false,
}: {
  className?: string;
  size?: number;
  priority?: boolean;
}) {
  return (
    // Plain <img>: a small fixed-size asset, and swapping the file should not
    // require touching next/image config.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={LOGO_SRC}
      alt={`${COMPANY_NAME} logo`}
      width={size}
      height={size}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      className={cn("block object-contain", className)}
      style={{ width: size, height: size }}
    />
  );
}

export function BrandLockup({
  className,
  tone = "light",
}: {
  className?: string;
  tone?: "light" | "dark";
}) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <BrandLogo size={34} priority />
      <span className="min-w-0 leading-tight">
        <span
          className={cn(
            "block truncate font-display text-[15px] font-semibold",
            tone === "light" ? "text-white" : "text-ink",
          )}
        >
          {COMPANY_NAME}
        </span>
        <span
          className={cn(
            "block truncate text-[10px] font-medium tracking-wider uppercase",
            tone === "light" ? "text-brand-200" : "text-ink-muted",
          )}
        >
          {APP_NAME}
        </span>
      </span>
    </span>
  );
}
