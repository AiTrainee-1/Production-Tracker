"use client";

import * as React from "react";
import { useActionState } from "react";

import { Alert } from "@/components/ui/surface";
import type { ActionState } from "@/app/admin/actions";

const EMPTY: ActionState = {};

/**
 * Wraps a Server Action in `useActionState` and hands the current state to
 * its children, so every form gets pending + error + success handling free.
 */
export function ActionForm({
  action,
  className,
  children,
  resetOnSuccess,
  ...rest
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  className?: string;
  resetOnSuccess?: boolean;
  children: (state: ActionState) => React.ReactNode;
} & Omit<React.FormHTMLAttributes<HTMLFormElement>, "action" | "children">) {
  const [state, formAction] = useActionState(action, EMPTY);
  const ref = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (resetOnSuccess && state.ok) ref.current?.reset();
  }, [resetOnSuccess, state]);

  return (
    <form ref={ref} action={formAction} className={className} {...rest}>
      {children(state)}
    </form>
  );
}

export function FormStatus({ state }: { state: ActionState }) {
  if (state.error) {
    return (
      <Alert tone="error" className="mb-4">
        {state.error}
      </Alert>
    );
  }
  if (state.ok && state.message) {
    return (
      <Alert tone="success" className="mb-4">
        {state.message}
      </Alert>
    );
  }
  return null;
}

/** Delete/confirm button for actions that take only FormData. */
export function ConfirmButton({
  confirm,
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { confirm: string }) {
  return (
    <button
      type="submit"
      onClick={(e) => {
        if (!window.confirm(confirm)) e.preventDefault();
      }}
      className={className}
      {...props}
    >
      {children}
    </button>
  );
}
