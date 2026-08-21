"use client";

import { Save, Trash2 } from "lucide-react";

import { deleteOrder, updateOrderStatus } from "@/app/admin/actions";
import { ActionForm, ConfirmButton, FormStatus } from "@/components/ui/action-form";
import { Field, Select, SubmitButton } from "@/components/ui/primitives";
import { CardBody } from "@/components/ui/surface";
import { formatNumber } from "@/lib/metrics";
import { formatDate } from "@/lib/time";
import { ORDER_STATUS_LABEL, type Order, type OrderStatus } from "@/lib/types";

const STATUSES = Object.keys(ORDER_STATUS_LABEL) as OrderStatus[];

/**
 * Order details are fixed once created — changing quantity or colour after
 * lines are recording against the order would silently invalidate the
 * numbers. Only the status can be changed.
 */
export function OrderStatusForm({ order }: { order: Order }) {
  const details: Array<{ label: string; value: string }> = [
    { label: "Order number", value: order.order_number },
    { label: "Order name", value: order.order_name },
    { label: "Colour", value: order.color || "—" },
    { label: "Style", value: order.style || "—" },
    { label: "Quantity", value: `${formatNumber(order.quantity)} pcs` },
    { label: "Delivery date", value: formatDate(order.delivery_date) },
    {
      label: "Rate per piece",
      value: order.rate_per_piece ? formatNumber(order.rate_per_piece) : "—",
    },
    { label: "Created", value: formatDate(order.created_at) },
  ];

  return (
    <CardBody>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
        {details.map((item) => (
          <div key={item.label} className="min-w-0">
            <dt className="text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
              {item.label}
            </dt>
            <dd className="truncate font-medium text-ink">{item.value}</dd>
          </div>
        ))}
      </dl>

      {order.notes && (
        <p className="mt-4 rounded-md border border-line bg-surface-muted px-3 py-2 text-sm text-ink-soft">
          {order.notes}
        </p>
      )}

      <div className="mt-5 border-t border-line pt-5">
        <ActionForm action={updateOrderStatus}>
          {(state) => (
            <>
              <FormStatus state={state} />
              <input type="hidden" name="id" value={order.id} />

              <div className="flex flex-wrap items-end gap-3">
                <Field
                  label="Status"
                  htmlFor="status"
                  className="min-w-[200px] flex-1 sm:max-w-xs"
                  hint="The only order detail that can be changed after creation."
                >
                  <Select id="status" name="status" defaultValue={order.status}>
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {ORDER_STATUS_LABEL[s]}
                      </option>
                    ))}
                  </Select>
                </Field>

                <SubmitButton pendingLabel="Saving…" className="mb-0.5">
                  <Save className="size-4" aria-hidden />
                  Save status
                </SubmitButton>
              </div>
            </>
          )}
        </ActionForm>
      </div>
    </CardBody>
  );
}

export function DeleteOrderButton({ order }: { order: Order }) {
  return (
    <form action={deleteOrder}>
      <input type="hidden" name="id" value={order.id} />
      <ConfirmButton
        confirm={`Delete order ${order.order_number}? All line assignments and recorded output for it will be permanently removed.`}
        className="inline-flex min-h-11 items-center gap-2 rounded-md border border-clay-200 bg-clay-50 px-4 text-sm font-medium text-clay-700 transition-colors hover:bg-clay-100"
      >
        <Trash2 className="size-4" aria-hidden />
        Delete order
      </ConfirmButton>
    </form>
  );
}
