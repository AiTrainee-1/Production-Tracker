"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

import { Label, Select } from "@/components/ui/primitives";
import { Loader } from "@/components/ui/loader";
import { shiftDate } from "@/lib/time";
import type { Order } from "@/lib/types";

/**
 * Changing order, stage or date refetches the whole board on the server.
 * `useTransition` keeps the current numbers on screen and reports pending, so
 * we can show the loader instead of the page going blank.
 */
function useParamSetter() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = React.useTransition();

  const setParam = React.useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(patch)) {
        if (value === null || value === "") next.delete(key);
        else next.set(key, value);
      }
      startTransition(() => {
        router.push(`${pathname}?${next.toString()}`, { scroll: false });
      });
    },
    [router, pathname, searchParams],
  );

  return { setParam, pending };
}

export function OrderPicker({
  orders,
  selectedId,
}: {
  orders: Order[];
  selectedId: string;
}) {
  const { setParam, pending } = useParamSetter();

  return (
    <div className="min-w-0 flex-1 sm:max-w-sm">
      <Label htmlFor="md-order">
        Order
        {pending && (
          <span className="ml-2 inline-flex align-middle">
            <Loader size="sm" showWord={false} label="Loading order" />
          </span>
        )}
      </Label>
      <Select
        id="md-order"
        value={selectedId}
        disabled={pending}
        onChange={(e) => setParam({ order: e.target.value })}
      >
        {orders.map((order) => (
          <option key={order.id} value={order.id}>
            {order.order_number} — {order.order_name}
          </option>
        ))}
      </Select>
    </div>
  );
}

export function DatePicker({
  date,
  today,
}: {
  date: string;
  today: string;
}) {
  const { setParam, pending } = useParamSetter();

  return (
    <div className="min-w-0">
      <Label htmlFor="md-date">Date</Label>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label="Previous day"
          disabled={pending}
          onClick={() => setParam({ date: shiftDate(date, -1) })}
          className="flex size-11 shrink-0 items-center justify-center rounded-md border border-line-strong bg-surface text-ink-soft transition-colors hover:border-brand-300 hover:bg-brand-50 disabled:opacity-40"
        >
          <ChevronLeft className="size-4" aria-hidden />
        </button>

        <div className="relative min-w-0 flex-1">
          <CalendarDays
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
            aria-hidden
          />
          <input
            id="md-date"
            type="date"
            value={date}
            max={today}
            disabled={pending}
            onChange={(e) => setParam({ date: e.target.value || null })}
            className="h-11 w-full rounded-md border border-line-strong bg-surface pr-2 pl-9 text-sm text-ink transition-colors hover:border-brand-300 focus:border-brand-500 focus:outline-none"
          />
        </div>

        <button
          type="button"
          aria-label="Next day"
          disabled={pending || date >= today}
          onClick={() => setParam({ date: shiftDate(date, 1) })}
          className="flex size-11 shrink-0 items-center justify-center rounded-md border border-line-strong bg-surface text-ink-soft transition-colors hover:border-brand-300 hover:bg-brand-50 disabled:opacity-40 disabled:hover:border-line-strong disabled:hover:bg-surface"
        >
          <ChevronRight className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

/** Quietly refreshes server data so the board stays live during the shift. */
export function LiveRefresh({ seconds = 90 }: { seconds?: number }) {
  const router = useRouter();

  React.useEffect(() => {
    const id = window.setInterval(() => router.refresh(), seconds * 1000);
    return () => window.clearInterval(id);
  }, [router, seconds]);

  return null;
}
