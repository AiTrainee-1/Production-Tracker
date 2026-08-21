"use client";

import * as React from "react";
import { CheckCircle2, Clock, Lock, Save, TriangleAlert } from "lucide-react";

import { saveEntry } from "@/app/line/actions";
import { ActionForm, FormStatus } from "@/components/ui/action-form";
import { Field, Input, SubmitButton, Textarea } from "@/components/ui/primitives";
import { Badge, Card, CardBody, CardHeader } from "@/components/ui/surface";
import { formatNumber, formatSigned, type Slot } from "@/lib/metrics";
import { formatClock } from "@/lib/time";
import { cn } from "@/lib/utils";

/**
 * The one slot that is open for entry right now. Everything else on the page
 * is read-only, so this is the only place data can be submitted.
 */
export function OpenSlotCard({
  assignmentId,
  date,
  slot,
  carriedFrom,
}: {
  assignmentId: string;
  date: string;
  slot: Slot;
  /** Set when this is yesterday's final hour, being recorded this morning. */
  carriedFrom?: string;
}) {
  return (
    <Card
      className={carriedFrom ? "border-clay-300 shadow-raised" : "border-brand-300 shadow-raised"}
    >
      <CardHeader
        title={
          carriedFrom
            ? `Carried forward — ${slot.label}`
            : `Record output — ${slot.label}`
        }
        description={
          carriedFrom
            ? `The final hour of ${carriedFrom} (${formatClock(slot.start)} to ${formatClock(slot.end)}) · target ${formatNumber(slot.target)} pieces`
            : `${formatClock(slot.start)} to ${formatClock(slot.end)} · target ${formatNumber(slot.target)} pieces`
        }
        icon={Clock}
        action={
          carriedFrom ? (
            <Badge tone="clay">Yesterday</Badge>
          ) : slot.overdue ? (
            <Badge tone="clay">Overdue</Badge>
          ) : (
            <Badge tone="brand">Due now</Badge>
          )
        }
      />
      <ActionForm action={saveEntry}>
        {(state) => (
          <CardBody>
            <FormStatus state={state} />

            <input type="hidden" name="assignment_id" value={assignmentId} />
            <input type="hidden" name="entry_date" value={date} />
            <input type="hidden" name="slot_key" value={slot.key} />
            <input type="hidden" name="label" value={slot.label} />
            <input type="hidden" name="start_time" value={slot.start} />
            <input type="hidden" name="end_time" value={slot.end} />

            <div className="grid gap-4 sm:grid-cols-[1.2fr_1fr]">
              <Field
                label="Pieces produced"
                htmlFor={`open-qty-${date}`}
                required
                error={state.fieldErrors?.qty}
              >
                <Input
                  id={`open-qty-${date}`}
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

              <Field label="Rejected pieces" htmlFor={`open-rejected-${date}`}>
                <Input
                  id={`open-rejected-${date}`}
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

            <Field label="Remarks" htmlFor={`open-remarks-${date}`} className="mt-4">
              <Textarea
                id={`open-remarks-${date}`}
                name="remarks"
                rows={2}
                placeholder="Machine breakdown, absentees, style change…"
              />
            </Field>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-1.5 text-xs text-clay-700">
                <TriangleAlert className="size-3.5 shrink-0" aria-hidden />
                Check the figure before submitting — entries cannot be changed
                afterwards.
              </p>
              <SubmitButton size="lg" pendingLabel="Submitting…">
                <Save className="size-4" aria-hidden />
                Submit entry
              </SubmitButton>
            </div>
          </CardBody>
        )}
      </ActionForm>
    </Card>
  );
}

const STATE_META: Record<
  Slot["state"],
  { label: string; tone: "mint" | "clay" | "neutral"; Icon: React.ComponentType<{ className?: string }> }
> = {
  filled: { label: "Recorded", tone: "mint", Icon: CheckCircle2 },
  open: { label: "Due now", tone: "clay", Icon: Clock },
  upcoming: { label: "Not open yet", tone: "neutral", Icon: Lock },
};

function slotStateLabel(slot: Slot): string {
  if (slot.state === "upcoming" && slot.carriesToNextDay) {
    return "Entered tomorrow morning";
  }
  return STATE_META[slot.state].label;
}

function SlotRow({ slot }: { slot: Slot }) {
  const meta = STATE_META[slot.state];
  const variance = slot.actual === null ? null : slot.actual - slot.target;

  return (
    <li
      className={cn(
        "flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-3.5 sm:p-4",
        slot.state === "open" && "bg-clay-50/60",
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-md",
            slot.state === "filled"
              ? "bg-mint-100 text-mint-700"
              : slot.state === "open"
                ? "bg-clay-100 text-clay-700"
                : "bg-surface-muted text-ink-muted",
          )}
        >
          <meta.Icon className="size-4" />
        </span>

        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-ink">
            {slot.label}
            <span className="ml-2 text-xs font-normal text-ink-muted">
              entry at {formatClock(slot.end)}
            </span>
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <Badge tone={meta.tone}>{slotStateLabel(slot)}</Badge>
            <span className="tnum">Target {formatNumber(slot.target)}</span>
            {slot.rejected > 0 && (
              <span className="tnum">Rejected {formatNumber(slot.rejected)}</span>
            )}
            {slot.remarks && (
              <span className="max-w-[220px] truncate italic">“{slot.remarks}”</span>
            )}
          </p>
        </div>
      </div>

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
    </li>
  );
}

/** Read-only record of the day. Nothing here can be edited. */
export function SlotList({ slots }: { slots: Slot[] }) {
  return (
    <Card>
      <CardHeader
        title="Today's schedule"
        description="Output is recorded once at each scheduled time and is final afterwards."
      />
      <ul className="divide-y divide-line">
        {slots.map((slot) => (
          <SlotRow key={slot.key} slot={slot} />
        ))}
      </ul>
    </Card>
  );
}
