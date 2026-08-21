import * as React from "react";

import { BrandLogo } from "@/components/brand-logo";
import { COMPANY_NAME } from "@/lib/brand";
import { cn } from "@/lib/utils";

type LoaderSize = "sm" | "md" | "lg";

/**
 * Sizes drive the CSS custom properties the stylesheet reads, so one set of
 * rules covers every placement. Widths stay under the smallest phone we
 * support (320px) so the loader never forces a horizontal scroll.
 */
const SIZES: Record<LoaderSize, React.CSSProperties> = {
  sm: { "--ukt-width": "132px", "--ukt-bar": "3px", "--ukt-word": "0.625rem" },
  md: { "--ukt-width": "220px", "--ukt-bar": "5px", "--ukt-word": "0.8125rem" },
  lg: { "--ukt-width": "272px", "--ukt-bar": "6px", "--ukt-word": "0.9375rem" },
} as Record<LoaderSize, React.CSSProperties>;

/**
 * The UK Textiles loader: a sweeping bar that throws sparks off its leading
 * edge, with the wordmark below lit by the same travelling gradient.
 *
 * Pure CSS, so it works in Server Components and in `loading.tsx` files
 * without shipping any JavaScript.
 */
export function Loader({
  size = "md",
  label = "Loading",
  showWord = true,
  /** Set false when an ancestor already announces the loading state. */
  announce = true,
  className,
  style,
}: {
  size?: LoaderSize;
  label?: string;
  showWord?: boolean;
  announce?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div
      className={cn("ukt", className)}
      style={{ ...SIZES[size], ...style }}
      {...(announce ? { role: "status", "aria-live": "polite" as const } : {})}
    >
      <div className="ukt__track">
        <div className="ukt__bar" />
      </div>
      {showWord && (
        <p className="ukt__word" aria-hidden={!announce}>
          {COMPANY_NAME}
        </p>
      )}
      {announce && <span className="sr-only">{label}…</span>}
    </div>
  );
}

/**
 * Loader centred in its own region — the default for a card body, a table
 * that is still loading, or a whole page area.
 */
export function LoaderRegion({
  label = "Loading",
  size = "md",
  minHeight,
  withLogo = false,
  className,
}: {
  label?: string;
  size?: LoaderSize;
  minHeight?: number | string;
  withLogo?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn("ukt-region", className)}
      style={
        minHeight
          ? ({
              "--ukt-min":
                typeof minHeight === "number" ? `${minHeight}px` : minHeight,
            } as React.CSSProperties)
          : undefined
      }
      role="status"
      aria-live="polite"
    >
      {withLogo && <BrandLogo size={52} />}
      {/* The region announces; the inner loader must not repeat it. */}
      <Loader size={size} announce={false} />
      <p className="text-xs text-ink-muted">{label}…</p>
    </div>
  );
}

/**
 * Translucent sheet over content that is being replaced in place — used while
 * the MD switches order, stage or date and the server fetches the new board.
 * The parent needs `position: relative`.
 */
export function LoaderVeil({ label = "Loading" }: { label?: string }) {
  return (
    <div className="ukt-veil">
      <Loader size="md" label={label} />
    </div>
  );
}

/** Full-page loader, for route-level `loading.tsx` shells. */
export function LoaderScreen({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <LoaderRegion label={label} size="lg" withLogo />
    </div>
  );
}
