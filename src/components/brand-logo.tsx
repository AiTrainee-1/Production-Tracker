import * as React from "react";

import { COMPANY_NAME, COMPANY_TAGLINE, LOGO_SRC } from "@/lib/brand";
import { cn } from "@/lib/utils";

export function BrandLogo({
  className,
  size = 32,
}: {
  className?: string;
  size?: number;
}) {
  return (
    // Plain <img>: the logo is a small fixed-size asset and swapping the file
    // should not require touching next/image config.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={LOGO_SRC}
      alt={`${COMPANY_NAME} logo`}
      width={size}
      height={size}
      className={cn("shrink-0 rounded-md object-contain", className)}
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
      <BrandLogo size={32} />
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
          {COMPANY_TAGLINE}
        </span>
      </span>
    </span>
  );
}
