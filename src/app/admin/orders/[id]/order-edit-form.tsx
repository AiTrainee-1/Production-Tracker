"use client";

import { Save, Trash2 } from "lucide-react";

import { deleteOrder, updateOrder } from "@/app/admin/actions";
import { ActionForm, ConfirmButton, FormStatus } from "@/components/ui/action-form";
import { Field, Input, Select, SubmitButton, Textarea } from "@/components/ui/primitives";
import { CardBody } from "@/components/ui/surface";
import { ORDER_STATUS_LABEL, type Order, type OrderStatus } from "@/lib/types";

const STATUSES = Object.keys(ORDER_STATUS_LABEL) as OrderStatus[];

export function OrderEditForm({ order }: { order: Order }) {
  return (
    <ActionForm action={updateOrder}>
      {(state) => (
        <CardBody>
          <FormStatus state={state} />
          <input type="hidden" name="id" value={order.id} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Order name" htmlFor="order_name" required>
              <Input id="order_name" name="order_name" defaultValue={order.order_name} required />
            </Field>

            <Field label="Status" htmlFor="status">
              <Select id="status" name="status" defaultValue={order.status}>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {ORDER_STATUS_LABEL[s]}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Colour" htmlFor="color">
              <Input id="color" name="color" defaultValue={order.color ?? ""} />
            </Field>

            <Field label="Style" htmlFor="style">
              <Input id="style" name="style" defaultValue={order.style ?? ""} />
            </Field>

            <Field label="Quantity (pieces)" htmlFor="quantity" required>
              <Input
                id="quantity"
                name="quantity"
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                defaultValue={order.quantity}
                required
              />
            </Field>

            <Field label="Delivery date" htmlFor="delivery_date">
              <Input
                id="delivery_date"
                name="delivery_date"
                type="date"
                defaultValue={order.delivery_date ?? ""}
              />
            </Field>

            <Field label="Rate per piece" htmlFor="rate_per_piece">
              <Input
                id="rate_per_piece"
                name="rate_per_piece"
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                defaultValue={order.rate_per_piece ?? ""}
              />
            </Field>

            <Field label="Notes" htmlFor="notes" className="sm:col-span-2">
              <Textarea id="notes" name="notes" rows={2} defaultValue={order.notes ?? ""} />
            </Field>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
            <SubmitButton pendingLabel="Saving…">
              <Save className="size-4" aria-hidden />
              Save order
            </SubmitButton>
          </div>
        </CardBody>
      )}
    </ActionForm>
  );
}

export function DeleteOrderButton({ order }: { order: Order }) {
  return (
    <form action={deleteOrder}>
      <input type="hidden" name="id" value={order.id} />
      <ConfirmButton
        confirm={`Delete order ${order.order_number}? All line assignments, plans and recorded output for it will be permanently removed.`}
        className="inline-flex min-h-11 items-center gap-2 rounded-md border border-clay-200 bg-clay-50 px-4 text-sm font-medium text-clay-700 transition-colors hover:bg-clay-100"
      >
        <Trash2 className="size-4" aria-hidden />
        Delete order
      </ConfirmButton>
    </form>
  );
}
