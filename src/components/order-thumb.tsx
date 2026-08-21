import { Shirt } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Order image with reserved space so loading never shifts the layout,
 * and a neutral placeholder when no image was uploaded.
 */
export function OrderThumb({
  src,
  alt,
  size = 44,
  className,
}: {
  src: string | null | undefined;
  alt: string;
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-surface-muted",
        className,
      )}
      style={{ width: size, height: size }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
        />
      ) : (
        <Shirt className="size-1/2 text-brand-200" aria-hidden />
      )}
    </span>
  );
}
