"use client";

import * as React from "react";
import { CalendarCheck, Save, Wand2 } from "lucide-react";

import { savePlan } from "@/app/line/actions";
import { ActionForm, FormStatus } from "@/components/ui/action-form";
import { Button, Field, Input, Label, SubmitButton, Textarea } from "@/components/ui/primitives";
import { Card, CardBody, CardHeader, TableWrap, Td, Th } from "@/components/ui/surface";
import { formatNumber } from "@/lib/metrics";
import type { Slot } from "@/lib/metrics";
import { formatClock } from "@/lib/time";
import type { DailyPlan, InputMethod } from "@/lib/types";

export function PlanningForm({
  assignmentId,
  date,
  method,
  slots,
  plan,
}: {
  assignmentId: string;
  date: string;
  method: InputMethod;
  slots: Slot[];
  plan: DailyPlan | null;
}) {
  const unit = method === "hourly" ? "hour" : "shift";
  const [targets, setTargets] = React.useState<number[]>(() =>
    slots.map((s) => s.target),
  );
  const [dayTarget, setDayTarget] = React.useState<string>(
    String(plan?.target_qty || ""),
  );
  const [perSlot, setPerSlot] = React.useState<string>(
    String(plan?.per_slot_qty || ""),
  );

  const total = targets.reduce((sum, n) => sum + n, 0);

  /** Spread the day target across the slots, remainder on the last ones. */
  function distributeDayTarget() {
    const target = Math.max(0, Math.round(Number(dayTarget) || 0));
    const count = slots.length;
    if (count === 0) return;
    const base = Math.floor(target / count);
    const remainder = target - base * count;
    setTargets(slots.map((_, i) => (i >= count - remainder ? base + 1 : base)));
    setPerSlot(String(base));
  }

  /** Put the same number on every slot. */
  function applyPerSlot() {
    const value = Math.max(0, Math.round(Number(perSlot) || 0));
    setTargets(slots.map(() => value));
    setDayTarget(String(value * slots.length));
  }

  function updateSlot(index: number, value: string) {
    const parsed = Math.max(0, Math.round(Number(value) || 0));
    setTargets((current) => current.map((n, i) => (i === index ? parsed : n)));
  }

  return (
    <Card>
      <CardHeader
        title="Today's planning"
        description={`Set the day target and how many pieces should come off the line each ${unit}.`}
        icon={CalendarCheck}
      />

      <ActionForm action={savePlan}>
        {(state) => (
          <>
            <CardBody>
              <FormStatus state={state} />
              <input type="hidden" name="assignment_id" value={assignmentId} />
              <input type="hidden" name="plan_date" value={date} />
              <input type="hidden" name="target_qty" value={total} />
              <input type="hidden" name="per_slot_qty" value={perSlot || 0} />

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="day-target">Day target (pieces)</Label>
                  <div className="flex gap-2">
                    <Input
                      id="day-target"
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      value={dayTarget}
                      onChange={(e) => setDayTarget(e.target.value)}
                      placeholder="e.g. 800"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={distributeDayTarget}
                      className="shrink-0"
                    >
                      <Wand2 className="size-4" aria-hidden />
                      Split
                    </Button>
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    Splits evenly across all {slots.length} {unit}s.
                  </p>
                </div>

                <div>
                  <Label htmlFor="per-slot">
                    Expected output per {unit} (pieces)
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      id="per-slot"
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      value={perSlot}
                      onChange={(e) => setPerSlot(e.target.value)}
                      placeholder="e.g. 70"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={applyPerSlot}
                      className="shrink-0"
                    >
                      Apply
                    </Button>
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    Sets the same figure on every {unit}.
                  </p>
                </div>
              </div>

              <p className="mt-4 rounded-md border border-brand-200 bg-brand-50 px-3 py-2 text-sm text-brand-700">
                Planned total:{" "}
                <span className="tnum font-semibold">{formatNumber(total)} pieces</span>{" "}
                across {slots.length} {unit}
                {slots.length === 1 ? "" : "s"}. This is what the MD dashboard
                measures actual output against.
              </p>
            </CardBody>

            <TableWrap>
              <thead>
                <tr>
                  <Th>{method === "hourly" ? "Hour" : "Shift"}</Th>
                  <Th>Time</Th>
                  <Th className="w-40 text-right">Target pieces</Th>
                </tr>
              </thead>
              <tbody>
                {slots.map((slot, index) => (
                  <tr key={slot.key}>
                    <Td className="font-medium whitespace-nowrap">
                      {method === "hourly" ? `Hour ${index + 1}` : slot.label}
                    </Td>
                    <Td className="text-xs whitespace-nowrap text-ink-muted">
                      {formatClock(slot.start)} – {formatClock(slot.end)}
                    </Td>
                    <Td className="text-right">
                      <input type="hidden" name="slot_key" value={slot.key} />
                      <input type="hidden" name="slot_label" value={slot.label} />
                      <input type="hidden" name="slot_start" value={slot.start} />
                      <input type="hidden" name="slot_end" value={slot.end} />
                      <Input
                        name="slot_target"
                        type="number"
                        min={0}
                        step={1}
                        inputMode="numeric"
                        aria-label={`Target for ${slot.label}`}
                        value={targets[index] ?? 0}
                        onChange={(e) => updateSlot(index, e.target.value)}
                        className="h-10 w-full max-w-32 text-right tabular-nums"
                      />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>

            <CardBody className="border-t border-line">
              <Field label="Notes for the day" htmlFor="plan-notes">
                <Textarea
                  id="plan-notes"
                  name="notes"
                  rows={2}
                  defaultValue={plan?.notes ?? ""}
                  placeholder="Machine changeover at 2pm, new style trial, etc."
                />
              </Field>

              <div className="mt-4 flex justify-end">
                <SubmitButton pendingLabel="Saving plan…">
                  <Save className="size-4" aria-hidden />
                  Save plan
                </SubmitButton>
              </div>
            </CardBody>
          </>
        )}
      </ActionForm>
    </Card>
  );
}
