"use client";

import * as React from "react";
import { Plus, Save, Target, Trash2 } from "lucide-react";

import {
  createAssignment,
  deleteAssignment,
  updateAssignment,
} from "@/app/admin/actions";
import { ActionForm, ConfirmButton, FormStatus } from "@/components/ui/action-form";
import { Checkbox, Field, Input, Label, Select, SubmitButton } from "@/components/ui/primitives";
import { Alert, Badge, Card, CardBody } from "@/components/ui/surface";
import { formatNumber } from "@/lib/metrics";
import {
  ENTRY_TIMES,
  PRODUCTION_HOURS_PER_DAY,
  dayFromHourly,
  hourlyFromDay,
} from "@/lib/schedule";
import { formatClock, formatRange } from "@/lib/time";
import type {
  InputMethod,
  OrderAssignment,
  ProductionLine,
  ProductionStage,
  Profile,
  ShiftSlot,
  ShiftTemplate,
} from "@/lib/types";

type TemplateWithSlots = ShiftTemplate & { slots: ShiftSlot[] };

/**
 * Order Target — the single source of truth. Whatever is set here is what the
 * line in-charge sees on their entry screen and what the MD dashboard measures
 * against. The two figures are two views of one number, so editing either
 * updates the other.
 */
function OrderTargetFields({
  idPrefix,
  slotCount,
  defaultDaily,
  defaultHourly,
}: {
  idPrefix: string;
  slotCount: number;
  defaultDaily?: number | null;
  defaultHourly?: number | null;
}) {
  const initialHourly =
    defaultHourly ?? (defaultDaily ? Math.round(defaultDaily / slotCount) : null);
  const initialDaily = defaultDaily ?? (defaultHourly ? defaultHourly * slotCount : null);

  const [hourly, setHourly] = React.useState(
    initialHourly ? String(initialHourly) : "",
  );
  const [daily, setDaily] = React.useState(initialDaily ? String(initialDaily) : "");

  function onDaily(raw: string) {
    setDaily(raw);
    const value = Number(raw);
    setHourly(
      raw === "" || !Number.isFinite(value) ? "" : String(hourlyFromDay(value)),
    );
  }

  function onHourly(raw: string) {
    setHourly(raw);
    const value = Number(raw);
    setDaily(
      raw === "" || !Number.isFinite(value) ? "" : String(dayFromHourly(value)),
    );
  }

  return (
    <fieldset className="sm:col-span-2">
      <legend className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-ink">
        <Target className="size-4 text-brand-400" aria-hidden />
        Order target for this line
      </legend>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="One day target (pieces)"
          htmlFor={`${idPrefix}-daily_target`}
          hint={`Across all ${slotCount} production hours.`}
        >
          <Input
            id={`${idPrefix}-daily_target`}
            name="daily_target"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            value={daily}
            onChange={(e) => onDaily(e.target.value)}
            placeholder="e.g. 800"
          />
        </Field>

        <Field
          label="One hour target (pieces)"
          htmlFor={`${idPrefix}-hourly_target`}
          hint="What each scheduled entry is measured against."
        >
          <Input
            id={`${idPrefix}-hourly_target`}
            name="hourly_target"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            value={hourly}
            onChange={(e) => onHourly(e.target.value)}
            placeholder="e.g. 80"
          />
        </Field>
      </div>

      <p className="mt-2 text-xs text-ink-muted">
        {hourly && daily
          ? `${formatNumber(Number(hourly))} pieces per hour × ${slotCount} hours = ${formatNumber(Number(daily))} pieces per day.`
          : `Fill in either figure — the other is worked out from ${slotCount} production hours a day.`}
      </p>
    </fieldset>
  );
}

/** Hourly vs shift, plus whatever that choice depends on. */
function MethodFields({
  idPrefix,
  templates,
  defaultMethod = "hourly",
  defaultTemplateId,
  error,
}: {
  idPrefix: string;
  templates: TemplateWithSlots[];
  defaultMethod?: InputMethod;
  defaultTemplateId?: string | null;
  error?: string;
}) {
  const [method, setMethod] = React.useState<InputMethod>(defaultMethod);
  const [templateId, setTemplateId] = React.useState(
    defaultTemplateId ?? templates[0]?.id ?? "",
  );

  const selected = templates.find((t) => t.id === templateId);

  return (
    <>
      <fieldset className="sm:col-span-2">
        <legend className="mb-1.5 block text-[13px] font-medium text-ink-soft">
          Production input method
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            {
              value: "hourly" as const,
              title: "Hourly",
              body: `Output entered at the ${PRODUCTION_HOURS_PER_DAY} scheduled times.`,
            },
            {
              value: "shift" as const,
              title: "Shift-based",
              body: "Output entered once per configured shift.",
            },
          ].map((option) => (
            <label
              key={option.value}
              className={`flex cursor-pointer gap-2.5 rounded-md border p-3 transition-colors duration-200 ${
                method === option.value
                  ? "border-brand-500 bg-brand-50"
                  : "border-line hover:border-brand-300 hover:bg-brand-50/50"
              }`}
            >
              <input
                type="radio"
                name="method"
                value={option.value}
                checked={method === option.value}
                onChange={() => setMethod(option.value)}
                className="mt-0.5 size-4 accent-brand-500"
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-ink">{option.title}</span>
                <span className="block text-xs text-ink-muted">{option.body}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {method === "shift" ? (
        <div className="sm:col-span-2">
          <Field
            label="Shift timings"
            htmlFor={`${idPrefix}-shift_template_id`}
            required
            error={error}
            hint="Edit or add sets under Shift Timings."
          >
            <Select
              id={`${idPrefix}-shift_template_id`}
              name="shift_template_id"
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
            >
              <option value="">Select a shift set…</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.slots.length} shifts)
                </option>
              ))}
            </Select>
          </Field>

          {selected && selected.slots.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {selected.slots.map((s) => (
                <Badge key={s.id} tone="sage">
                  {s.label}: {formatRange(s.start_time, s.end_time)}
                </Badge>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="sm:col-span-2">
          <input type="hidden" name="shift_template_id" value="" />
          <Label>Scheduled entry times</Label>
          <div className="flex flex-wrap gap-1.5">
            {ENTRY_TIMES.map((time) => (
              <Badge key={time} tone="brand">
                {formatClock(time)}
              </Badge>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-ink-muted">
            {PRODUCTION_HOURS_PER_DAY} production hours between 8:30 AM and 8:00 PM;
            the gaps between these times are breaks. The in-charge can only
            record output at these times.
          </p>
        </div>
      )}
    </>
  );
}

export function AssignLineForm({
  orderId,
  stage,
  stageLabel,
  lines,
  templates,
  incharges,
  assignedLineIds,
}: {
  orderId: string;
  stage: ProductionStage;
  stageLabel: string;
  lines: ProductionLine[];
  templates: TemplateWithSlots[];
  incharges: Profile[];
  assignedLineIds: string[];
}) {
  const available = lines.filter(
    (l) => l.is_active && !assignedLineIds.includes(l.id),
  );

  // Collapsed by default — assigning is occasional, reviewing is constant.
  return (
    <Card>
      <details className="group">
        <summary className="flex min-h-14 items-center gap-2.5 px-4 py-3 text-sm font-semibold text-ink sm:px-5">
          <Plus className="size-4 shrink-0 text-brand-400" aria-hidden />
          <span className="min-w-0 flex-1">
            Assign a production line
            <span className="ml-1.5 font-normal text-ink-muted">
              to {stageLabel.toLowerCase()}
            </span>
          </span>
          <span className="text-xs font-medium text-brand-600 group-open:hidden">
            Expand
          </span>
          <span className="hidden text-xs font-medium text-brand-600 group-open:inline">
            Collapse
          </span>
        </summary>

        <CardBody className="border-t border-line">
        {available.length === 0 ? (
          <Alert tone="info">
            Every active line is already assigned to this stage.
          </Alert>
        ) : (
          <ActionForm action={createAssignment} resetOnSuccess>
            {(state) => (
              <>
                <FormStatus state={state} />
                <input type="hidden" name="order_id" value={orderId} />
                <input type="hidden" name="stage" value={stage} />

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Production line"
                    htmlFor="line_id"
                    required
                    error={state.fieldErrors?.line_id}
                  >
                    <Select id="line_id" name="line_id" required defaultValue="">
                      <option value="" disabled>
                        Select a line…
                      </option>
                      {available.map((line) => (
                        <option key={line.id} value={line.id}>
                          {line.code} — {line.name}
                        </option>
                      ))}
                    </Select>
                  </Field>

                  <Field
                    label="Line in-charge"
                    htmlFor="incharge_id"
                    hint="Optional. Adds them to the line so they can record output."
                  >
                    <Select id="incharge_id" name="incharge_id" defaultValue="">
                      <option value="">Keep current in-charges</option>
                      {incharges.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name || p.username}
                        </option>
                      ))}
                    </Select>
                  </Field>

                  <MethodFields
                    idPrefix="new"
                    templates={templates}
                    error={state.fieldErrors?.shift_template_id}
                  />

                  <OrderTargetFields
                    idPrefix="new"
                    slotCount={PRODUCTION_HOURS_PER_DAY}
                  />

                  <Field
                    label="Total pieces for this stage"
                    htmlFor="target_quantity"
                    hint="Optional. The whole run on this line, not a daily figure."
                  >
                    <Input
                      id="target_quantity"
                      name="target_quantity"
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      placeholder="e.g. 4000"
                    />
                  </Field>
                </div>

                <div className="mt-4 flex justify-end">
                  <SubmitButton pendingLabel="Assigning…">
                    <Plus className="size-4" aria-hidden />
                    Assign line
                  </SubmitButton>
                </div>
              </>
            )}
          </ActionForm>
        )}
        </CardBody>
      </details>
    </Card>
  );
}

export function EditAssignmentForm({
  assignment,
  line,
  templates,
}: {
  assignment: OrderAssignment;
  line: ProductionLine;
  templates: TemplateWithSlots[];
}) {
  const slotCount =
    assignment.method === "shift"
      ? (templates.find((t) => t.id === assignment.shift_template_id)?.slots.length ??
        PRODUCTION_HOURS_PER_DAY)
      : PRODUCTION_HOURS_PER_DAY;

  return (
    <ActionForm action={updateAssignment}>
      {(state) => (
        <>
          <FormStatus state={state} />
          <input type="hidden" name="id" value={assignment.id} />

          <div className="grid gap-4 sm:grid-cols-2">
            <MethodFields
              idPrefix={assignment.id}
              templates={templates}
              defaultMethod={assignment.method}
              defaultTemplateId={assignment.shift_template_id}
            />

            <OrderTargetFields
              idPrefix={assignment.id}
              slotCount={slotCount}
              defaultDaily={assignment.daily_target}
              defaultHourly={assignment.hourly_target}
            />

            <Field label="Total pieces for this stage" htmlFor={`${assignment.id}-target`}>
              <Input
                id={`${assignment.id}-target`}
                name="target_quantity"
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                defaultValue={assignment.target_quantity ?? ""}
              />
            </Field>

            <div className="flex items-end pb-2.5">
              <Label
                htmlFor={`${assignment.id}-active`}
                className="mb-0 flex items-center gap-2 text-sm"
              >
                <Checkbox
                  id={`${assignment.id}-active`}
                  name="is_active"
                  defaultChecked={assignment.is_active}
                />
                Active
              </Label>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-ink-muted">
              Line {line.code} · {line.name}
            </span>
            <SubmitButton size="sm" variant="secondary" pendingLabel="Saving…">
              <Save className="size-4" aria-hidden />
              Save changes
            </SubmitButton>
          </div>
        </>
      )}
    </ActionForm>
  );
}

export function RemoveAssignmentButton({
  assignmentId,
  lineCode,
}: {
  assignmentId: string;
  lineCode: string;
}) {
  return (
    <form action={deleteAssignment}>
      <input type="hidden" name="id" value={assignmentId} />
      <ConfirmButton
        confirm={`Remove line ${lineCode} from this stage? Recorded output for it will be deleted.`}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium text-clay-700 transition-colors hover:bg-clay-50"
      >
        <Trash2 className="size-4" aria-hidden />
        Remove
      </ConfirmButton>
    </form>
  );
}
