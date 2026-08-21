"use client";

import { useActionState } from "react";
import { Lock, User } from "lucide-react";

import { signIn, type LoginState } from "@/app/login/actions";
import { Field, Input, SubmitButton } from "@/components/ui/primitives";
import { Alert } from "@/components/ui/surface";

const INITIAL: LoginState = {};

export function LoginForm({ notice }: { notice?: string }) {
  const [state, formAction] = useActionState(signIn, INITIAL);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {notice && <Alert tone="warning">{notice}</Alert>}
      {state.error && (
        <Alert tone="error" title="Sign in failed">
          {state.error}
        </Alert>
      )}

      <Field label="Username" htmlFor="username" required>
        <div className="relative">
          <User
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
            aria-hidden
          />
          <Input
            id="username"
            name="username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            placeholder="e.g. admin"
            className="pl-9"
            aria-invalid={state.error ? true : undefined}
          />
        </div>
      </Field>

      <Field label="Password" htmlFor="password" required>
        <div className="relative">
          <Lock
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
            aria-hidden
          />
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="••••••••"
            className="pl-9"
            aria-invalid={state.error ? true : undefined}
          />
        </div>
      </Field>

      <SubmitButton size="lg" className="w-full" pendingLabel="Signing in…">
        Sign in
      </SubmitButton>
    </form>
  );
}
