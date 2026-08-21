"use client";

import { Plus, Save, Trash2, UserPlus, UserMinus } from "lucide-react";

import {
  assignIncharge,
  deleteLine,
  removeIncharge,
  saveLine,
} from "@/app/admin/actions";
import { ActionForm, ConfirmButton, FormStatus } from "@/components/ui/action-form";
import { Checkbox, Field, Input, Label, Select, SubmitButton } from "@/components/ui/primitives";
import { Badge, Card, CardBody, CardHeader } from "@/components/ui/surface";
import { STAGES, STAGE_LABEL, type ProductionLine, type ProductionStage, type Profile } from "@/lib/types";

export function NewLineForm({ category }: { category?: ProductionStage }) {
  return (
    <Card>
      <CardHeader
        title={
          category ? `Add a ${STAGE_LABEL[category].toLowerCase()} line` : "Add a production line"
        }
        description="Lines are shared across every order."
        icon={Plus}
      />
      <CardBody>
        <ActionForm action={saveLine} resetOnSuccess>
          {(state) => (
            <>
              <FormStatus state={state} />
              {category ? (
                <input type="hidden" name="category" value={category} />
              ) : null}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {!category && (
                  <Field label="Section" htmlFor="category" required>
                    <Select id="category" name="category" defaultValue="production">
                      {STAGES.map((st) => (
                        <option key={st} value={st}>
                          {STAGE_LABEL[st]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                )}
                <Field label="Code" htmlFor="code" required hint="Short, e.g. L1">
                  <Input id="code" name="code" required maxLength={12} placeholder="L1" />
                </Field>
                <Field label="Name" htmlFor="name" required>
                  <Input id="name" name="name" required placeholder="Line 1" />
                </Field>
                <Field label="Operators" htmlFor="capacity" hint="Optional headcount.">
                  <Input
                    id="capacity"
                    name="capacity"
                    type="number"
                    min={0}
                    step={1}
                    inputMode="numeric"
                    placeholder="40"
                  />
                </Field>
                <Field
                  label="Running cost per hour"
                  htmlFor="hourly_cost"
                  hint="Optional. Used for the value-based profit/loss figure."
                >
                  <Input
                    id="hourly_cost"
                    name="hourly_cost"
                    type="number"
                    min={0}
                    step="0.01"
                    inputMode="decimal"
                    placeholder="1800"
                  />
                </Field>
                <Field label="Description" htmlFor="description" className="sm:col-span-2">
                  <Input id="description" name="description" placeholder="Stitching line 1" />
                </Field>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3">
                <Label htmlFor="new-active" className="mb-0 flex items-center gap-2 text-sm">
                  <Checkbox id="new-active" name="is_active" defaultChecked />
                  Active
                </Label>
                <SubmitButton pendingLabel="Adding…">
                  <Plus className="size-4" aria-hidden />
                  Add line
                </SubmitButton>
              </div>
            </>
          )}
        </ActionForm>
      </CardBody>
    </Card>
  );
}

export function LineRow({
  line,
  incharges,
  candidates,
}: {
  line: ProductionLine;
  incharges: Profile[];
  candidates: Profile[];
}) {
  const unassigned = candidates.filter(
    (c) => !incharges.some((i) => i.id === c.id),
  );

  return (
    <div className="p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-medium text-ink">
            <span className="rounded bg-brand-500 px-1.5 py-0.5 font-display text-xs font-semibold text-white">
              {line.code}
            </span>
            {line.name}
            {!line.is_active && <Badge tone="clay">Inactive</Badge>}
          </p>
          <p className="mt-0.5 text-xs text-ink-muted">
            {line.description || "No description"}
            {line.capacity ? ` · ${line.capacity} operators` : ""}
          </p>
        </div>

        <form action={deleteLine}>
          <input type="hidden" name="id" value={line.id} />
          <ConfirmButton
            confirm={`Delete line ${line.code}? This is only possible if it has no order assignments.`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium text-clay-700 transition-colors hover:bg-clay-50"
          >
            <Trash2 className="size-4" aria-hidden />
            Delete
          </ConfirmButton>
        </form>
      </div>

      {/* ------------------------------------------------- in-charges */}
      <div className="mt-3 rounded-md border border-line bg-surface-muted p-3">
        <p className="mb-2 text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
          Line in-charges
        </p>

        {incharges.length === 0 ? (
          <p className="mb-2.5 text-xs text-ink-muted">
            Nobody assigned — this line cannot record output yet.
          </p>
        ) : (
          <ul className="mb-2.5 flex flex-wrap gap-1.5">
            {incharges.map((person) => (
              <li key={person.id}>
                <form action={removeIncharge} className="inline-flex">
                  <input type="hidden" name="line_id" value={line.id} />
                  <input type="hidden" name="profile_id" value={person.id} />
                  <span className="inline-flex items-center gap-1 rounded border border-brand-200 bg-brand-50 py-0.5 pr-1 pl-2 text-xs font-medium text-brand-700">
                    {person.full_name || person.username}
                    <ConfirmButton
                      confirm={`Remove ${person.full_name || person.username} from line ${line.code}?`}
                      aria-label={`Remove ${person.full_name || person.username} from line ${line.code}`}
                      className="flex size-6 items-center justify-center rounded text-brand-500 hover:bg-brand-100 hover:text-clay-700"
                    >
                      <UserMinus className="size-3.5" aria-hidden />
                    </ConfirmButton>
                  </span>
                </form>
              </li>
            ))}
          </ul>
        )}

        {unassigned.length > 0 && (
          <ActionForm action={assignIncharge} className="flex flex-wrap items-end gap-2">
            {(state) => (
              <>
                <input type="hidden" name="line_id" value={line.id} />
                <div className="min-w-[200px] flex-1">
                  <Label htmlFor={`${line.id}-incharge`}>Assign an in-charge</Label>
                  <Select id={`${line.id}-incharge`} name="profile_id" defaultValue="">
                    <option value="" disabled>
                      Select a user…
                    </option>
                    {unassigned.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name || p.username}
                      </option>
                    ))}
                  </Select>
                </div>
                <SubmitButton size="md" variant="secondary" pendingLabel="Assigning…">
                  <UserPlus className="size-4" aria-hidden />
                  Assign
                </SubmitButton>
                {state.error && (
                  <p className="w-full text-xs font-medium text-danger">{state.error}</p>
                )}
              </>
            )}
          </ActionForm>
        )}
      </div>

      {/* ------------------------------------------------------ edit */}
      <details className="mt-3">
        <summary className="inline-flex min-h-9 items-center text-[13px] font-medium text-brand-600 hover:text-brand-700">
          Edit line
        </summary>
        <div className="mt-2 rounded-md border border-line p-3.5">
          <ActionForm action={saveLine}>
            {(state) => (
              <>
                <FormStatus state={state} />
                <input type="hidden" name="id" value={line.id} />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Field label="Section" htmlFor={`${line.id}-category`}>
                    <Select
                      id={`${line.id}-category`}
                      name="category"
                      defaultValue={line.category}
                    >
                      {STAGES.map((st) => (
                        <option key={st} value={st}>
                          {STAGE_LABEL[st]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Code" htmlFor={`${line.id}-code`} required>
                    <Input id={`${line.id}-code`} name="code" defaultValue={line.code} required />
                  </Field>
                  <Field label="Name" htmlFor={`${line.id}-name`} required>
                    <Input id={`${line.id}-name`} name="name" defaultValue={line.name} required />
                  </Field>
                  <Field label="Operators" htmlFor={`${line.id}-capacity`}>
                    <Input
                      id={`${line.id}-capacity`}
                      name="capacity"
                      type="number"
                      min={0}
                      step={1}
                      defaultValue={line.capacity ?? ""}
                    />
                  </Field>
                  <Field label="Running cost per hour" htmlFor={`${line.id}-cost`}>
                    <Input
                      id={`${line.id}-cost`}
                      name="hourly_cost"
                      type="number"
                      min={0}
                      step="0.01"
                      defaultValue={line.hourly_cost ?? ""}
                    />
                  </Field>
                  <Field
                    label="Description"
                    htmlFor={`${line.id}-description`}
                    className="sm:col-span-2"
                  >
                    <Input
                      id={`${line.id}-description`}
                      name="description"
                      defaultValue={line.description ?? ""}
                    />
                  </Field>
                </div>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <Label
                    htmlFor={`${line.id}-active`}
                    className="mb-0 flex items-center gap-2 text-sm"
                  >
                    <Checkbox
                      id={`${line.id}-active`}
                      name="is_active"
                      defaultChecked={line.is_active}
                    />
                    Active
                  </Label>
                  <SubmitButton size="sm" variant="secondary" pendingLabel="Saving…">
                    <Save className="size-4" aria-hidden />
                    Save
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
