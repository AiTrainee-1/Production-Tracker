"use client";

import * as React from "react";
import { AtSign, KeyRound, Save, Trash2, UserPlus } from "lucide-react";

import {
  createUser,
  deleteUser,
  resetPassword,
  updateUser,
} from "@/app/admin/actions";
import { ActionForm, ConfirmButton, FormStatus } from "@/components/ui/action-form";
import {
  Checkbox,
  Field,
  Input,
  Label,
  Select,
  SubmitButton,
} from "@/components/ui/primitives";
import { Badge, Card, CardBody, CardHeader } from "@/components/ui/surface";
import { ROLE_LABEL, type ProductionLine, type Profile, type UserRole } from "@/lib/types";
import { USERNAME_PATTERN } from "@/lib/username";

const ROLES: UserRole[] = ["admin", "md", "line_incharge"];

const ROLE_TONE: Record<UserRole, "brand" | "mint" | "sage"> = {
  admin: "brand",
  md: "mint",
  line_incharge: "sage",
};

export function NewUserForm({ lines }: { lines: ProductionLine[] }) {
  const [role, setRole] = React.useState<UserRole>("line_incharge");

  return (
    <Card>
      <CardHeader
        title="Create a user"
        description="Admins, the MD and line in-charges all sign in with the credentials you set here."
        icon={UserPlus}
      />
      <CardBody>
        <ActionForm action={createUser} resetOnSuccess>
          {(state) => (
            <>
              <FormStatus state={state} />

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Full name"
                  htmlFor="full_name"
                  required
                  error={state.fieldErrors?.full_name}
                >
                  <Input id="full_name" name="full_name" required placeholder="Ravi Kumar" />
                </Field>

                <Field
                  label="Username"
                  htmlFor="username"
                  required
                  error={state.fieldErrors?.username}
                  hint="What they type to sign in. Letters, numbers, dots, dashes or underscores."
                >
                  <Input
                    id="username"
                    name="username"
                    type="text"
                    required
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    minLength={3}
                    maxLength={30}
                    pattern={USERNAME_PATTERN}
                    placeholder="ravi.kumar"
                  />
                </Field>

                <Field
                  label="Temporary password"
                  htmlFor="password"
                  required
                  error={state.fieldErrors?.password}
                  hint="At least 8 characters. Give it to the user directly; they can keep or change it later."
                >
                  <Input
                    id="password"
                    name="password"
                    type="text"
                    required
                    autoComplete="off"
                    minLength={8}
                  />
                </Field>

                <Field label="Phone" htmlFor="phone">
                  <Input id="phone" name="phone" type="tel" autoComplete="off" />
                </Field>

                <Field label="Role" htmlFor="role" required>
                  <Select
                    id="role"
                    name="role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABEL[r]}
                      </option>
                    ))}
                  </Select>
                </Field>

                {role === "line_incharge" && (
                  <Field
                    label="Assign to production line"
                    htmlFor="line_id"
                    hint="Optional now — you can also assign lines later."
                  >
                    <Select id="line_id" name="line_id" defaultValue="">
                      <option value="">No line yet</option>
                      {lines
                        .filter((l) => l.is_active)
                        .map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.code} — {l.name}
                          </option>
                        ))}
                    </Select>
                  </Field>
                )}
              </div>

              <p className="mt-3 text-xs text-ink-muted">
                {role === "md"
                  ? "MD users see the management dashboard only — they cannot change orders or configuration."
                  : role === "admin"
                    ? "Admins manage orders, lines, shift timings and users."
                    : "Line in-charges plan their line's day and record actual output."}
              </p>

              <div className="mt-4 flex justify-end">
                <SubmitButton pendingLabel="Creating…">
                  <UserPlus className="size-4" aria-hidden />
                  Create user
                </SubmitButton>
              </div>
            </>
          )}
        </ActionForm>
      </CardBody>
    </Card>
  );
}

export function UserRow({
  user,
  lineNames,
  isSelf,
}: {
  user: Profile;
  lineNames: string[];
  isSelf: boolean;
}) {
  return (
    <div className="p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-medium text-ink">
            {user.full_name || "Unnamed user"}
            <Badge tone={ROLE_TONE[user.role]}>{ROLE_LABEL[user.role]}</Badge>
            {!user.is_active && <Badge tone="clay">Deactivated</Badge>}
            {isSelf && <Badge>You</Badge>}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1 rounded bg-surface-muted px-1.5 py-0.5 font-medium text-ink-soft">
              <AtSign className="size-3" aria-hidden />
              {user.username}
            </span>
            {user.phone ? <span>{user.phone}</span> : null}
          </p>
          {user.role === "line_incharge" && (
            <p className="mt-1 text-xs text-ink-soft">
              Lines:{" "}
              {lineNames.length > 0 ? (
                lineNames.join(", ")
              ) : (
                <span className="text-clay-700">none assigned</span>
              )}
            </p>
          )}
        </div>

        {!isSelf && (
          <form action={deleteUser}>
            <input type="hidden" name="id" value={user.id} />
            <ConfirmButton
              confirm={`Permanently delete ${user.full_name || user.username} (${user.username})? They will lose access immediately.`}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium text-clay-700 transition-colors hover:bg-clay-50"
            >
              <Trash2 className="size-4" aria-hidden />
              Delete
            </ConfirmButton>
          </form>
        )}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <details>
          <summary className="inline-flex min-h-9 items-center text-[13px] font-medium text-brand-600 hover:text-brand-700">
            Edit details
          </summary>
          <div className="mt-2 rounded-md border border-line p-3.5">
            <ActionForm action={updateUser}>
              {(state) => (
                <>
                  <FormStatus state={state} />
                  <input type="hidden" name="id" value={user.id} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Full name" htmlFor={`${user.id}-name`} required>
                      <Input
                        id={`${user.id}-name`}
                        name="full_name"
                        defaultValue={user.full_name}
                        required
                      />
                    </Field>
                    <Field
                      label="Username"
                      htmlFor={`${user.id}-username`}
                      hint="Fixed after creation. Delete and recreate to change it."
                    >
                      <Input
                        id={`${user.id}-username`}
                        defaultValue={user.username}
                        readOnly
                        disabled
                      />
                    </Field>
                    <Field label="Phone" htmlFor={`${user.id}-phone`}>
                      <Input
                        id={`${user.id}-phone`}
                        name="phone"
                        type="tel"
                        defaultValue={user.phone ?? ""}
                      />
                    </Field>
                    <Field label="Role" htmlFor={`${user.id}-role`}>
                      <Select
                        id={`${user.id}-role`}
                        name="role"
                        defaultValue={user.role}
                        disabled={isSelf}
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABEL[r]}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <div className="flex items-end pb-2.5">
                      <Label
                        htmlFor={`${user.id}-active`}
                        className="mb-0 flex items-center gap-2 text-sm"
                      >
                        <Checkbox
                          id={`${user.id}-active`}
                          name="is_active"
                          defaultChecked={user.is_active}
                        />
                        Can sign in
                      </Label>
                    </div>
                  </div>
                  {isSelf && (
                    <input type="hidden" name="role" value={user.role} />
                  )}
                  <div className="mt-3 flex justify-end">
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

        <details>
          <summary className="inline-flex min-h-9 items-center text-[13px] font-medium text-brand-600 hover:text-brand-700">
            Reset password
          </summary>
          <div className="mt-2 rounded-md border border-line p-3.5">
            <ActionForm action={resetPassword} resetOnSuccess>
              {(state) => (
                <>
                  <FormStatus state={state} />
                  <input type="hidden" name="id" value={user.id} />
                  <Field
                    label="New password"
                    htmlFor={`${user.id}-password`}
                    required
                    error={state.fieldErrors?.password}
                    hint="At least 8 characters. Give it to the user yourself."
                  >
                    <Input
                      id={`${user.id}-password`}
                      name="password"
                      type="text"
                      minLength={8}
                      autoComplete="off"
                      required
                    />
                  </Field>
                  <div className="mt-3 flex justify-end">
                    <SubmitButton size="sm" variant="secondary" pendingLabel="Resetting…">
                      <KeyRound className="size-4" aria-hidden />
                      Set password
                    </SubmitButton>
                  </div>
                </>
              )}
            </ActionForm>
          </div>
        </details>
      </div>
    </div>
  );
}
