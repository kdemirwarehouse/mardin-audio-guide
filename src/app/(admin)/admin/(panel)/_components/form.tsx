"use client";

// Small form kit for the admin: a <form> bound to a server action with a pending state and error messages, and
// labelled fields that show their own error. Deliberately plain (T4 design components are not used yet).
import { createContext, useActionState, useContext, useId, type ReactNode } from "react";
import type { FormState } from "../_lib/form-state";

const StateContext = createContext<FormState | null>(null);

/** The state of the enclosing `ActionForm` (its last result and field errors), for fields that draw themselves. */
export function useFormState(): FormState | null {
  return useContext(StateContext);
}

type Action = (previous: FormState | null, formData: FormData) => Promise<FormState>;

const buttonBase =
  "rounded border px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50";

export function ActionForm({
  action,
  children,
  submitLabel,
  pendingLabel = "Kaydediliyor…",
  confirmMessage,
  className = "grid gap-4",
  variant = "primary",
}: {
  action: Action;
  children?: ReactNode;
  submitLabel: string;
  pendingLabel?: string;
  /** Asks "are you sure?" in the browser before submitting (unpublish, unlink). */
  confirmMessage?: string;
  className?: string;
  variant?: "primary" | "secondary" | "danger";
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const tone =
    variant === "primary"
      ? "bg-foreground text-background"
      : variant === "danger"
        ? "border-red-700 text-red-700 dark:border-red-400 dark:text-red-400"
        : "";

  return (
    <StateContext.Provider value={state}>
      <form
        action={formAction}
        className={className}
        onSubmit={(event) => {
          if (confirmMessage && !window.confirm(confirmMessage)) event.preventDefault();
        }}
      >
        {children}
        {state && (
          <p
            role={state.ok ? "status" : "alert"}
            className={`rounded border px-3 py-2 text-sm ${
              state.ok ? "border-green-700/40" : "border-red-700/50 text-red-700 dark:text-red-400"
            }`}
          >
            {state.message}
          </p>
        )}
        <div>
          <button type="submit" disabled={pending} className={`${buttonBase} ${tone}`}>
            {pending ? pendingLabel : submitLabel}
          </button>
        </div>
      </form>
    </StateContext.Provider>
  );
}

interface FieldProps {
  name: string;
  label: string;
  defaultValue?: string | number | null;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
}

const controlClass = "w-full rounded border bg-transparent px-3 py-2 text-sm disabled:opacity-60";

function useFieldState(name: string, defaultValue: FieldProps["defaultValue"]) {
  const state = useContext(StateContext);
  const id = useId();
  // After a failed submit show what the admin typed, not the stored value.
  const value = state?.values?.[name] ?? (defaultValue === null || defaultValue === undefined ? "" : String(defaultValue));
  const error = state?.fieldErrors?.[name];
  return { id, value, error };
}

function FieldFrame({
  id,
  label,
  required,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="text-xs opacity-70">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

function describedBy(id: string, hint?: string, error?: string) {
  return [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined;
}

export function TextField({
  type = "text",
  inputMode,
  ...props
}: FieldProps & { type?: "text" | "url" | "date"; inputMode?: "decimal" | "numeric" }) {
  const { id, value, error } = useFieldState(props.name, props.defaultValue);
  return (
    <FieldFrame id={id} label={props.label} required={props.required} hint={props.hint} error={error}>
      <input
        id={id}
        name={props.name}
        type={type}
        inputMode={inputMode}
        defaultValue={value}
        key={value}
        required={props.required}
        disabled={props.disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, props.hint, error)}
        className={controlClass}
      />
    </FieldFrame>
  );
}

export function TextArea({ rows = 6, ...props }: FieldProps & { rows?: number }) {
  const { id, value, error } = useFieldState(props.name, props.defaultValue);
  return (
    <FieldFrame id={id} label={props.label} required={props.required} hint={props.hint} error={error}>
      <textarea
        id={id}
        name={props.name}
        rows={rows}
        defaultValue={value}
        key={value}
        required={props.required}
        disabled={props.disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, props.hint, error)}
        className={controlClass}
      />
    </FieldFrame>
  );
}

export function SelectField({
  options,
  placeholder,
  ...props
}: FieldProps & { options: readonly { value: string; label: string }[]; placeholder?: string }) {
  const { id, value, error } = useFieldState(props.name, props.defaultValue);
  return (
    <FieldFrame id={id} label={props.label} required={props.required} hint={props.hint} error={error}>
      <select
        id={id}
        name={props.name}
        defaultValue={value}
        key={value}
        required={props.required}
        disabled={props.disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, props.hint, error)}
        className={controlClass}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldFrame>
  );
}
