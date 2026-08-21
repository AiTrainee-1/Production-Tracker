"use client";

import * as React from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ Button */

type ButtonVariant = "primary" | "secondary" | "ghost" | "accent" | "danger";
type ButtonSize = "sm" | "md" | "lg";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-500 text-white hover:bg-brand-600 active:bg-brand-700 disabled:bg-brand-300",
  secondary:
    "bg-surface text-ink border border-line-strong hover:bg-brand-50 hover:border-brand-300 active:bg-brand-100",
  ghost: "bg-transparent text-ink-soft hover:bg-brand-50 hover:text-brand-600",
  accent:
    "bg-clay-500 text-white hover:bg-clay-600 active:bg-clay-700 disabled:bg-clay-300",
  danger:
    "bg-danger text-white hover:opacity-90 active:opacity-95 disabled:opacity-50",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-[13px] gap-1.5",
  md: "h-11 px-4 text-sm gap-2",
  lg: "h-12 px-6 text-[15px] gap-2",
};

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    { className, variant = "primary", size = "md", loading, children, disabled, ...props },
    ref,
  ) {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          "inline-flex items-center justify-center rounded-md font-medium whitespace-nowrap",
          "transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-70",
          VARIANTS[variant],
          SIZES[size],
          className,
        )}
        {...props}
      >
        {loading && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
        {children}
      </button>
    );
  },
);

/** Button wired to the enclosing <form action={serverAction}> pending state. */
export function SubmitButton({
  children,
  pendingLabel,
  ...props
}: ButtonProps & { pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" loading={pending} {...props}>
      {pending ? (pendingLabel ?? children) : children}
    </Button>
  );
}

/* ------------------------------------------------------------------- Field */

const CONTROL = cn(
  "w-full rounded-md border border-line-strong bg-surface px-3 text-sm text-ink",
  "placeholder:text-ink-muted/70 transition-colors duration-200",
  "hover:border-brand-300 focus:border-brand-500 focus:outline-none",
  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500",
  "disabled:bg-surface-muted disabled:text-ink-muted disabled:cursor-not-allowed",
  "aria-[invalid=true]:border-danger",
);

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cn(CONTROL, "h-11", className)} {...props} />;
});

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...props }, ref) {
  return <textarea ref={ref} className={cn(CONTROL, "min-h-20 py-2.5", className)} {...props} />;
});

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(function Select({ className, children, ...props }, ref) {
  return (
    <select ref={ref} className={cn(CONTROL, "h-11 pr-8", className)} {...props}>
      {children}
    </select>
  );
});

export function Label({
  className,
  children,
  required,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement> & { required?: boolean }) {
  return (
    <label
      className={cn(
        "block text-[13px] font-medium text-ink-soft mb-1.5",
        className,
      )}
      {...props}
    >
      {children}
      {required && (
        <span className="text-clay-600 ml-0.5" aria-hidden="true">
          *
        </span>
      )}
    </label>
  );
}

/** Label + control + helper/error text, wired up for screen readers. */
export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <Label htmlFor={htmlFor} required={required}>
        {label}
      </Label>
      {children}
      {hint && !error && (
        <p id={`${htmlFor}-hint`} className="mt-1 text-xs text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${htmlFor}-error`} className="mt-1 text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function Checkbox({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type="checkbox"
      className={cn(
        "size-4.5 rounded border-line-strong text-brand-500 accent-brand-500",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500",
        className,
      )}
      {...props}
    />
  );
}
