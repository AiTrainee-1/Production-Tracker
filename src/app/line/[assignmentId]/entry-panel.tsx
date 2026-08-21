"use client";

import * as React from "react";
import {
  CheckCircle2,
  Clock,
  Hourglass,
  Lock,
  Pencil,
  Save,
  Trash2,
} from "lucide-react";

import { deleteEntry, saveEntry } from "@/app/line/actions";
import { ActionForm, ConfirmButton, FormStatus } from "@/components/ui/action-form";
import { Field, Input, SubmitButton, Textarea } from "@/components/ui/primitives";
import { Badge, Card, CardBody, CardHeader } from "@/components/ui/surface";
import { formatNumber, formatSigned, type Slot } from "@/lib/metrics";
import { formatClock } from "@/lib/time";
import { cn } from "@/lib/utils";

const STATE_META: Record<
  Slot["state"],
  { label: string; tone: "mint" | "brand" | "clay" | "neutral"; Icon: React.ComponentType<{ className?: string }> }
> = {
  filled: { label: "Recorded", tone: "mint", Icon: CheckCircle2 },
  active: { label: "In progress", tone: "brand", Icon: Clock },
  pending: { label: "Awaiting entry", tone: "clay", Icon: Hourglass },
  upcoming: { label: "Not started", tone: "neutral", Icon: Lock },
};

function SlotFields({
  assignmentId,
  date,
  slot,
}: {
  assignmentId: string;
  date: string;
  slot: Slot;
}) {
  return (
    <>
      <input type="hidden" name="assignment_id" value={assignmentId} />
      <input type="hidden" name="entry_date" value={date} />
      <input type="hidden" name="slot_key" value={slot.key} />
      <input type="hidden" name="label" value={slot.label} />
      <input type="hidden" name="start_time" value={slot.start} />
      <input type="hidden" name="end_time" value={slot.end} />
    </>
  );
}

/** The prominent "enter this hour now" card. */
export function NextSlotCard({
  assignmentId,
  date,
  slot,
  unit,
}: {
  assignmentId: string;
  date: string;
  slot: Slot;
  unit: string;
}) {
  return (
    <Card className="border-brand-300 shadow-raised">
      <CardHeader
        title={`Record output — ${slot.label}`}
        description={`${formatClock(slot.start)} to ${formatClock(slot.end)} · target ${formatNumber(slot.target)} pieces`}
        icon={Clock}
        action={
          slot.state === "pending" ? (
            <Badge tone="clay">Overdue</Badge>
          ) : (
            <Badge tone="brand">Current {unit}</Badge>
          )
        }
      />
      <ActionForm action={saveEntry}>
        {(state) => (
          <CardBody>
            <FormStatus state={state} />
            <SlotFields assignmentId={assignmentId} date={date} slot={slot} />

            <div className="grid gap-4 sm:grid-cols-[1.2fr_1fr]">
              <Field
                label="Pieces produced"
                htmlFor="next-qty"
                required
                error={state.fieldErrors?.qty}
              >
                <Input
                  id="next-qty"
                  name="qty"
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  required
                  autoFocus
                  placeholder="0"
                  className="h-14 text-2xl font-semibold tabular-nums"
                />
              </Field>

              <Field label="Rejected pieces" htmlFor="next-rejected">
                <Input
                  id="next-rejected"
                  name="rejected_qty"
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  defaultValue={0}
                  className="h-14 text-2xl font-semibold tabular-nums"
                />
              </Field>
            </div>

            <Field label="Remarks" htmlFor="next-remarks" className="mt-4">
              <Textarea
                id="next-remarks"
                name="remarks"
                rows={2}
                placeholder="Machine breakdown, absentees, style change…"
              />
            </Field>

            <div className="mt-4 flex justify-end">
              <SubmitButton size="lg" pendingLabel="Saving…">
                <Save className="size-4" aria-hidden />
                Save and open next {unit}
              </SubmitButton>
            </div>
          </CardBody>
        )}
      </ActionForm>
    </Card>
  );
}

function SlotRow({
  assignmentId,
  date,
  slot,
  index,
  unit,
}: {
  assignmentId: string;
  date: string;
  slot: Slot;
  index: number;
  unit: string;
}) {
  const [editing, setEditing] = React.useState(false);
  const meta = STATE_META[slot.state];
  const variance = slot.actual === null ? null : slot.actual - slot.target;

  return (
    <li
      className={cn(
        "p-3.5 sm:p-4",
        slot.state === "pending" && "bg-clay-50/60",
        slot.state === "active" && "bg-brand-50/60",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-md text-xs font-semibold",
              slot.state === "filled"
                ? "bg-mint-100 text-mint-700"
                : slot.state === "pending"
                  ? "bg-clay-100 text-clay-700"
                  : slot.state === "active"
                    ? "bg-brand-100 text-brand-700"
                    : "bg-surface-muted text-ink-muted",
            )}
          >
            <meta.Icon className="size-4" />
          </span>

          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink">
              {unit === "hour" ? `Hour ${index + 1}` : slot.label}
              <span className="ml-2 text-xs font-normal text-ink-muted">
                {formatClock(slot.start)} – {formatClock(slot.end)}
              </span>
            </p>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
              <Badge tone={meta.tone}>{meta.label}</Badge>
              <span className="tnum">Target {formatNumber(slot.target)}</span>
              {slot.remarks && (
                <span className="max-w-[220px] truncate italic">“{slot.remarks}”</span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="tnum text-right">
            <span className="block text-lg leading-none font-semibold text-ink">
              {slot.actual === null ? "—" : formatNumber(slot.actual)}
            </span>
            {variance !== null && (
              <span
                className={cn(
                  "block text-xs font-medium",
                  variance > 0
                    ? "text-mint-700"
                    : variance < 0
                      ? "text-clay-700"
                      : "text-ink-muted",
                )}
              >
                {formatSigned(variance)}
              </span>
            )}
          </span>

          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            aria-expanded={editing}
            className="flex size-10 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-brand-50 hover:text-brand-600"
            aria-label={`${slot.actual === null ? "Enter" : "Edit"} output for ${slot.label}`}
          >
            <Pencil className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      {editing && (
        <div className="mt-3 rounded-md border border-line bg-surface p-3.5">
          <ActionForm action={saveEntry}>
            {(state) => (
              <>
                <FormStatus state={state} />
                <SlotFields assignmentId={assignmentId} date={date} slot={slot} />

                <div className="grid gap-3 sm:grid-cols-3">
                  <Field
                    label="Pieces produced"
                    htmlFor={`${slot.key}-qty`}
                    required
                    error={state.fieldErrors?.qty}
                  >
                    <Input
                      id={`${slot.key}-qty`}
                      name="qty"
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      required
                      defaultValue={slot.actual ?? ""}
                      className="tabular-nums"
                    />
                  </Field>
                  <Field label="Rejected" htmlFor={`${slot.key}-rejected`}>
                    <Input
                      id={`${slot.key}-rejected`}
                      name="rejected_qty"
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      defaultValue={slot.rejected}
                      className="tabular-nums"
                    />
                  </Field>
                  <Field label="Remarks" htmlFor={`${slot.key}-remarks`}>
                    <Input
                      id={`${slot.key}-remarks`}
                      name="remarks"
                      defaultValue={slot.remarks ?? ""}
                    />
                  </Field>
                </div>

                <div className="mt-3 flex justify-end">
                  <SubmitButton size="sm" pendingLabel="Saving…">
                    <Save className="size-4" aria-hidden />
                    Save
                  </SubmitButton>
                </div>
              </>
            )}
          </ActionForm>

          {/* Kept outside the form above - forms cannot be nested. */}
          {slot.actual !== null && (
            <form action={deleteEntry} className="mt-2 flex justify-end">
              <input type="hidden" name="assignment_id" value={assignmentId} />
              <input type="hidden" name="entry_date" value={date} />
              <input type="hidden" name="slot_key" value={slot.key} />
              <ConfirmButton
                confirm={`Delete the recorded output for ${slot.label}?`}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium text-clay-700 transition-colors hover:bg-clay-50"
              >
                <Trash2 className="size-4" aria-hidden />
                Delete entry
              </ConfirmButton>
            </form>
          )}
        </div>
      )}
    </li>
  );
}

export function SlotList({
  assignmentId,
  date,
  slots,
  unit,
}: {
  assignmentId: string;
  date: string;
  slots: Slot[];
  unit: string;
}) {
  return (
    <Card>
      <CardHeader
        title={unit === "hour" ? "Hourly output" : "Shift output"}
        description="Every slot for the day. Past slots stay editable so mistakes can be corrected."
      />
      <ul className="divide-y divide-line">
        {slots.map((slot, index) => (
          <SlotRow
            key={slot.key}
            assignmentId={assignmentId}
            date={date}
            slot={slot}
            index={index}
            unit={unit}
          />
        ))}
      </ul>
    </Card>
  );
}
