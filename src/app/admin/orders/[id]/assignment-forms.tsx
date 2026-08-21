"use client";

import * as React from "react";
import { Plus, Save, Trash2 } from "lucide-react";

import {
  createAssignment,
  deleteAssignment,
  updateAssignment,
} from "@/app/admin/actions";
import { ActionForm, ConfirmButton, FormStatus } from "@/components/ui/action-form";
import { Checkbox, Field, Input, Label, Select, SubmitButton } from "@/components/ui/primitives";
import { Alert, Badge, Card, CardBody, CardHeader } from "@/components/ui/surface";
import { formatRange } from "@/lib/time";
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

/** Hourly vs shift picker plus the fields that depend on the choice. */
function MethodFields({
  idPrefix,
  templates,
  defaultMethod = "hourly",
  defaultTemplateId,
  defaultStart = "08:30",
  defaultEnd = "20:00",
  error,
}: {
  idPrefix: string;
  templates: TemplateWithSlots[];
  defaultMethod?: InputMethod;
  defaultTemplateId?: string | null;
  defaultStart?: string;
  defaultEnd?: string;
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
          {(
            [
              {
                value: "hourly" as const,
                title: "Hourly",
                body: "The in-charge enters output at the end of every hour.",
              },
              {
                value: "shift" as const,
                title: "Shift-based",
                body: "Output is entered once per configured shift.",
              },
            ]
          ).map((option) => (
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
            hint="Edit or add sets under Shift Timings — timings are fully customisable."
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
        <>
          <input type="hidden" name="shift_template_id" value="" />
          <Field label="Day starts" htmlFor={`${idPrefix}-work_start`}>
            <Input
              id={`${idPrefix}-work_start`}
              name="work_start"
              type="time"
              defaultValue={defaultStart}
            />
          </Field>
          <Field label="Day ends" htmlFor={`${idPrefix}-work_end`}>
            <Input
              id={`${idPrefix}-work_end`}
              name="work_end"
              type="time"
              defaultValue={defaultEnd}
            />
          </Field>
        </>
      )}
    </>
  );
}

export function AssignLineForm({
  orderId,
  stage,
  lines,
  templates,
  incharges,
  assignedLineIds,
}: {
  orderId: string;
  stage: ProductionStage;
  lines: ProductionLine[];
  templates: TemplateWithSlots[];
  incharges: Profile[];
  assignedLineIds: string[];
}) {
  const available = lines.filter(
    (l) => l.is_active && !assignedLineIds.includes(l.id),
  );

  return (
    <Card>
      <CardHeader
        title="Assign a production line"
        description="Choose the line, how output will be entered, and who runs it."
        icon={Plus}
      />
      <CardBody>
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
                    hint="Optional. Adds them to the line so they can plan and enter output."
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

                  <Field
                    label="Stage target for this line"
                    htmlFor="target_quantity"
                    hint="Optional. Total pieces this line should finish for the order."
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
              defaultStart={assignment.work_start.slice(0, 5)}
              defaultEnd={assignment.work_end.slice(0, 5)}
            />

            <Field label="Stage target for this line" htmlFor={`${assignment.id}-target`}>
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
            <div className="flex gap-2">
              <SubmitButton size="sm" variant="secondary" pendingLabel="Saving…">
                <Save className="size-4" aria-hidden />
                Save changes
              </SubmitButton>
            </div>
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
        confirm={`Remove line ${lineCode} from this stage? Planning and entries recorded for it will be deleted.`}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium text-clay-700 transition-colors hover:bg-clay-50"
      >
        <Trash2 className="size-4" aria-hidden />
        Remove
      </ConfirmButton>
    </form>
  );
}
