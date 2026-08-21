"use client";

import * as React from "react";
import { ImagePlus, X } from "lucide-react";

import { createOrder } from "@/app/admin/actions";
import { ActionForm, FormStatus } from "@/components/ui/action-form";
import {
  Field,
  Input,
  SubmitButton,
  Textarea,
} from "@/components/ui/primitives";
import { Card, CardBody, CardHeader } from "@/components/ui/surface";

function ImagePicker({ error }: { error?: string }) {
  const [preview, setPreview] = React.useState<string | null>(null);
  const [name, setName] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (preview) URL.revokeObjectURL(preview);
    if (!file) {
      setPreview(null);
      setName(null);
      return;
    }
    setPreview(URL.createObjectURL(file));
    setName(file.name);
  }

  function clear() {
    if (inputRef.current) inputRef.current.value = "";
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setName(null);
  }

  return (
    <Field
      label="Order image"
      htmlFor="image"
      hint="PNG, JPG or WEBP up to 5 MB. Shown next to the order everywhere."
      error={error}
    >
      <div className="flex items-center gap-3">
        <span className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-md border border-dashed border-line-strong bg-surface-muted">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="size-full object-cover" />
          ) : (
            <ImagePlus className="size-6 text-brand-200" aria-hidden />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <input
            ref={inputRef}
            id="image"
            name="image"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={onChange}
            className="block w-full text-sm text-ink-soft file:mr-3 file:h-10 file:cursor-pointer file:rounded-md file:border file:border-line-strong file:bg-surface file:px-3 file:text-sm file:font-medium file:text-ink hover:file:bg-brand-50"
          />
          {name && (
            <button
              type="button"
              onClick={clear}
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-clay-700 hover:text-clay-800"
            >
              <X className="size-3" aria-hidden />
              Remove {name}
            </button>
          )}
        </div>
      </div>
    </Field>
  );
}

export function OrderForm() {
  return (
    <ActionForm action={createOrder}>
      {(state) => (
        <div className="space-y-5">
          <FormStatus state={state} />

          <Card>
            <CardHeader
              title="Order details"
              description="These identify the order everywhere in the app."
            />
            <CardBody className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Order number"
                htmlFor="order_number"
                required
                error={state.fieldErrors?.order_number}
              >
                <Input
                  id="order_number"
                  name="order_number"
                  required
                  placeholder="e.g. UKT-2451"
                  aria-invalid={!!state.fieldErrors?.order_number}
                />
              </Field>

              <Field
                label="Order name"
                htmlFor="order_name"
                required
                error={state.fieldErrors?.order_name}
              >
                <Input
                  id="order_name"
                  name="order_name"
                  required
                  placeholder="e.g. Men's Polo T-Shirt"
                  aria-invalid={!!state.fieldErrors?.order_name}
                />
              </Field>

              <Field label="Colour" htmlFor="color">
                <Input id="color" name="color" placeholder="e.g. Navy Blue" />
              </Field>

              <Field label="Style" htmlFor="style">
                <Input id="style" name="style" placeholder="e.g. ST-4412 Regular Fit" />
              </Field>

              <Field
                label="Quantity (pieces)"
                htmlFor="quantity"
                required
                error={state.fieldErrors?.quantity}
              >
                <Input
                  id="quantity"
                  name="quantity"
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  required
                  placeholder="e.g. 12000"
                  aria-invalid={!!state.fieldErrors?.quantity}
                />
              </Field>

              <Field label="Delivery date" htmlFor="delivery_date">
                <Input id="delivery_date" name="delivery_date" type="date" />
              </Field>

              <Field
                label="Rate per piece"
                htmlFor="rate_per_piece"
                hint="Optional. Enables the value column on the MD's profit/loss card."
              >
                <Input
                  id="rate_per_piece"
                  name="rate_per_piece"
                  type="number"
                  min={0}
                  step="0.01"
                  inputMode="decimal"
                  placeholder="e.g. 145"
                />
              </Field>

              <div className="sm:col-span-2">
                <ImagePicker error={state.fieldErrors?.image} />
              </div>

              <Field label="Notes" htmlFor="notes" className="sm:col-span-2">
                <Textarea
                  id="notes"
                  name="notes"
                  rows={3}
                  placeholder="Anything the floor should know about this order."
                />
              </Field>
            </CardBody>
          </Card>

          <div className="flex justify-end gap-2">
            <SubmitButton size="lg" pendingLabel="Creating…">
              Create order
            </SubmitButton>
          </div>
        </div>
      )}
    </ActionForm>
  );
}
