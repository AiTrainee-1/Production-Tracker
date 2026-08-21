"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";

import { Loader } from "@/components/ui/loader";

/**
 * Type an IO number to narrow the list. Debounced so each keystroke does not
 * refetch the board, and it keeps the current value in the URL so the view is
 * shareable and survives a refresh.
 */
export function OrderSearch({ initial }: { initial: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [value, setValue] = React.useState(initial);
  const [pending, startTransition] = React.useTransition();

  const commit = React.useCallback(
    (next: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (next.trim()) params.set("io", next.trim());
      else params.delete("io");
      startTransition(() => {
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
      });
    },
    [router, pathname, searchParams],
  );

  React.useEffect(() => {
    if (value === initial) return;
    const id = window.setTimeout(() => commit(value), 300);
    return () => window.clearTimeout(id);
  }, [value, initial, commit]);

  return (
    <div className="relative w-full sm:max-w-sm">
      <label htmlFor="io-search" className="sr-only">
        Search by IO number
      </label>
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
        aria-hidden
      />
      <input
        id="io-search"
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Search IO number…"
        autoComplete="off"
        className="h-11 w-full rounded-md border border-line-strong bg-surface pr-20 pl-9 text-sm text-ink transition-colors placeholder:text-ink-muted/70 hover:border-brand-300 focus:border-brand-500 focus:outline-none"
      />

      <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1.5">
        {pending && <Loader size="sm" showWord={false} label="Filtering orders" />}
        {value && (
          <button
            type="button"
            onClick={() => {
              setValue("");
              commit("");
            }}
            aria-label="Clear search"
            className="flex size-7 items-center justify-center rounded text-ink-muted transition-colors hover:bg-brand-50 hover:text-brand-600"
          >
            <X className="size-4" aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}
