"use client";

import * as React from "react";
import { Plus, Save, Trash2, X } from "lucide-react";

import { deleteShiftTemplate, saveShiftTemplate } from "@/app/admin/actions";
import { ActionForm, ConfirmButton, FormStatus } from "@/components/ui/action-form";
import { Field, Input, Label, SubmitButton } from "@/components/ui/primitives";
import { Card, CardBody, CardHeader } from "@/components/ui/surface";
import type { ShiftSlot, ShiftTemplate } from "@/lib/types";

type Row = { id: string; label: string; start: string; end: string };

const DEFAULT_ROWS: Row[] = [
  { id: "r1", label: "Shift 1", start: "08:30", end: "10:30" },
  { id: "r2", label: "Shift 2", start: "10:40", end: "12:30" },
  { id: "r3", label: "Shift 3", start: "13:20", end: "15:00" },
  { id: "r4", label: "Shift 4", start: "15:10", end: "17:30" },
  { id: "r5", label: "Shift 5", start: "17:40", end: "20:00" },
];

function SlotRows({ initial }: { initial: Row[] }) {
  const [rows, setRows] = React.useState<Row[]>(initial);

  function update(id: string, patch: Partial<Row>) {
    setRows((current) => current.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  function addRow() {
    const last = rows[rows.length - 1];
    setRows((current) => [
      ...current,
      {
        id: `r${Date.now()}`,
        label: `Shift ${current.length + 1}`,
        start: last?.end ?? "08:30",
        end: last?.end ?? "10:30",
      },
    ]);
  }

  return (
    <div>
      <Label>Shift timings</Label>

      <ul className="space-y-2">
        {rows.map((row, index) => {
          const invalid = row.start >= row.end;
          return (
            <li
              key={row.id}
              className="grid grid-cols-[1fr_auto] gap-2 rounded-md border border-line bg-surface-muted p-2.5 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center"
            >
              <Input
                aria-label={`Shift ${index + 1} name`}
                name="slot_label"
                value={row.label}
                onChange={(e) => update(row.id, { label: e.target.value })}
                placeholder={`Shift ${index + 1}`}
                className="h-10 bg-surface"
              />
              <Input
                aria-label={`Shift ${index + 1} start time`}
                name="slot_start"
                type="time"
                value={row.start}
                onChange={(e) => update(row.id, { start: e.target.value })}
                className="h-10 bg-surface"
                aria-invalid={invalid}
              />
              <Input
                aria-label={`Shift ${index + 1} end time`}
                name="slot_end"
                type="time"
                value={row.end}
                onChange={(e) => update(row.id, { end: e.target.value })}
                className="h-10 bg-surface"
                aria-invalid={invalid}
              />
              <button
                type="button"
                onClick={() => setRows((c) => c.filter((r) => r.id !== row.id))}
                aria-label={`Remove ${row.label || `shift ${index + 1}`}`}
                disabled={rows.length === 1}
                className="flex size-10 items-center justify-center justify-self-end rounded-md text-ink-muted transition-colors hover:bg-clay-50 hover:text-clay-700 disabled:opacity-40"
              >
                <X className="size-4" aria-hidden />
              </button>

              {invalid && (
                <p className="col-span-full text-xs font-medium text-danger">
                  End time must be after the start time.
                </p>
              )}
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        onClick={addRow}
        className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-md border border-dashed border-line-strong px-3 text-[13px] font-medium text-brand-600 transition-colors hover:border-brand-300 hover:bg-brand-50"
      >
        <Plus className="size-4" aria-hidden />
        Add shift
      </button>
    </div>
  );
}

export function NewShiftTemplateForm() {
  return (
    <Card>
      <CardHeader
        title="Create a shift timing set"
        description="Any number of shifts, any timings. Assign a set to an order when you choose shift-based input."
        icon={Plus}
      />
      <CardBody>
        <ActionForm action={saveShiftTemplate}>
          {(state) => (
            <>
              <FormStatus state={state} />
              <div className="mb-4 grid gap-4 sm:grid-cols-2">
                <Field label="Name" htmlFor="name" required>
                  <Input id="name" name="name" required placeholder="Standard 5-Shift Day" />
                </Field>
                <Field label="Description" htmlFor="description">
                  <Input id="description" name="description" placeholder="08:30 – 20:00 factory day" />
                </Field>
              </div>

              <SlotRows initial={DEFAULT_ROWS} />

              <div className="mt-4 flex justify-end">
                <SubmitButton pendingLabel="Saving…">
                  <Plus className="size-4" aria-hidden />
                  Create shift set
                </SubmitButton>
              </div>
            </>
          )}
        </ActionForm>
      </CardBody>
    </Card>
  );
}

export function EditShiftTemplate({
  template,
  canDelete,
}: {
  template: ShiftTemplate & { slots: ShiftSlot[] };
  canDelete: boolean;
}) {
  const initial: Row[] =
    template.slots.length > 0
      ? template.slots.map((s) => ({
          id: s.id,
          label: s.label,
          start: s.start_time.slice(0, 5),
          end: s.end_time.slice(0, 5),
        }))
      : [{ id: "r1", label: "Shift 1", start: "08:30", end: "10:30" }];

  return (
    <div className="p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium text-ink">{template.name}</p>
          <p className="mt-0.5 text-xs text-ink-muted">
            {template.description || `${template.slots.length} shifts`}
          </p>
        </div>

        {canDelete && (
          <form action={deleteShiftTemplate}>
            <input type="hidden" name="id" value={template.id} />
            <ConfirmButton
              confirm={`Delete "${template.name}"? Orders using it will fall back to hourly input.`}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium text-clay-700 transition-colors hover:bg-clay-50"
            >
              <Trash2 className="size-4" aria-hidden />
              Delete
            </ConfirmButton>
          </form>
        )}
      </div>

      <details>
        <summary className="inline-flex min-h-9 items-center text-[13px] font-medium text-brand-600 hover:text-brand-700">
          Edit timings
        </summary>
        <div className="mt-3 rounded-md border border-line p-3.5">
          <ActionForm action={saveShiftTemplate}>
            {(state) => (
              <>
                <FormStatus state={state} />
                <input type="hidden" name="id" value={template.id} />
                <div className="mb-4 grid gap-4 sm:grid-cols-2">
                  <Field label="Name" htmlFor={`${template.id}-name`} required>
                    <Input
                      id={`${template.id}-name`}
                      name="name"
                      defaultValue={template.name}
                      required
                    />
                  </Field>
                  <Field label="Description" htmlFor={`${template.id}-description`}>
                    <Input
                      id={`${template.id}-description`}
                      name="description"
                      defaultValue={template.description ?? ""}
                    />
                  </Field>
                </div>

                <SlotRows initial={initial} />

                <div className="mt-4 flex justify-end">
                  <SubmitButton size="sm" variant="secondary" pendingLabel="Saving…">
                    <Save className="size-4" aria-hidden />
                    Save timings
                  </SubmitButton>
                </div>
              </>
            )}
          </ActionForm>
        </div>
      </details>
    </div>
  );
}
