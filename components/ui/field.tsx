"use client";

import { AlertCircle } from "lucide-react";
import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/cn";

const CONTROL = cn(
  "w-full rounded-control border bg-surface px-3 text-body text-foreground",
  "placeholder:text-muted",
  "transition-[border-color,box-shadow] duration-150",
  "disabled:opacity-45",
);

type FieldShellProps = {
  label: string;
  hint?: string;
  error?: string;
  htmlFor: string;
  children: ReactNode;
};

function FieldShell({ label, hint, error, htmlFor, children }: FieldShellProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {/* Visible label, always. A placeholder disappears the moment you type. */}
      <label htmlFor={htmlFor} className="text-footnote font-medium">
        {label}
      </label>
      {children}
      {/* Help sits below the control, next to where the error will appear. */}
      {hint && !error && (
        <p id={`${htmlFor}-hint`} className="text-caption text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={`${htmlFor}-error`}
          role="alert"
          className="flex items-start gap-1 text-caption text-danger"
        >
          <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

/** The error replaces the hint, so only one of them is ever described. */
function describedBy(id: string, hint?: string, error?: string) {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  error?: string;
};

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, className, id, ...props },
  ref,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;

  return (
    <FieldShell label={label} hint={hint} error={error} htmlFor={fieldId}>
      <input
        ref={ref}
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, hint, error)}
        className={cn(
          CONTROL,
          "h-11",
          error
            ? "border-danger focus-visible:outline-danger"
            : "border-border-strong",
          className,
        )}
        {...props}
      />
    </FieldShell>
  );
});

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  hint?: string;
  error?: string;
};

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea({ label, hint, error, className, id, rows = 4, ...props }, ref) {
    const autoId = useId();
    const fieldId = id ?? autoId;

    return (
      <FieldShell label={label} hint={hint} error={error} htmlFor={fieldId}>
        <textarea
          ref={ref}
          id={fieldId}
          rows={rows}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fieldId, hint, error)}
          className={cn(
            CONTROL,
            "resize-y py-2.5 leading-6",
            error ? "border-danger" : "border-border-strong",
            className,
          )}
          {...props}
        />
      </FieldShell>
    );
  },
);
