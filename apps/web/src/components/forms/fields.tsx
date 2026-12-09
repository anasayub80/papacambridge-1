"use client";

import { Select, type SelectOption } from "@papacambridge/ui/select";
import { AlertCircle, Eye, EyeOff } from "lucide-react";
import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";

/*
 * Accessible form fields for the Phase 1A.7 demo forms (checkout, sign-in, sign-up, password
 * reset, contact). Visible labels, hints and errors tied to the control with aria-describedby,
 * aria-invalid on error, 16px text (no zoom on phones), and the theme's focus ring. Nothing here
 * submits anywhere: each form handles its own submit locally.
 */

interface FieldShellProps {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  optional?: boolean;
  children: (describedBy: string | undefined) => ReactNode;
  className?: string;
  /** Clicking the label only focuses the control, as with a native select (it would open the list). */
  labelFocusOnly?: boolean;
}

function FieldShell({ id, label, hint, error, optional, children, className = "", labelFocusOnly = false }: FieldShellProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={`ff ${className}`} data-invalid={error ? "" : undefined}>
      <label
        className="ff__label"
        htmlFor={id}
        onClick={
          labelFocusOnly
            ? (event) => {
                event.preventDefault();
                document.getElementById(id)?.focus();
              }
            : undefined
        }
      >
        {label}
        {optional ? <span className="ff__opt"> (optional)</span> : null}
      </label>
      {hint ? (
        <div className="ff__hint" id={hintId}>
          {hint}
        </div>
      ) : null}
      {children(describedBy)}
      {error ? (
        <p className="ff__err" id={errorId}>
          <AlertCircle width={16} height={16} strokeWidth={2} aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  optional?: boolean;
  fieldClassName?: string;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { id, label, hint, error, optional, fieldClassName, className = "", ...input },
  ref,
) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional} className={fieldClassName}>
      {(describedBy) => (
        <input
          ref={ref}
          id={id}
          className={`ff__control ${className}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          required={!optional}
          {...input}
        />
      )}
    </FieldShell>
  );
});

/** A password field with a Show / Hide toggle (a real button, announced by its pressed state). */
export const PasswordField = forwardRef<HTMLInputElement, TextFieldProps>(function PasswordField(
  { id, label, hint, error, optional, fieldClassName, className = "", ...input },
  ref,
) {
  const [visible, setVisible] = useState(false);
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional} className={fieldClassName}>
      {(describedBy) => (
        <span className="ff__pw">
          <input
            ref={ref}
            id={id}
            type={visible ? "text" : "password"}
            className={`ff__control ${className}`}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            required={!optional}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            {...input}
          />
          <button
            type="button"
            className="ff__eye"
            aria-controls={id}
            aria-pressed={visible}
            aria-label="Show password"
            onClick={() => setVisible((v) => !v)}
          >
            {visible ? (
              <EyeOff width={18} height={18} strokeWidth={2} aria-hidden="true" />
            ) : (
              <Eye width={18} height={18} strokeWidth={2} aria-hidden="true" />
            )}
            <span aria-hidden="true">{visible ? "Hide" : "Show"}</span>
          </button>
        </span>
      )}
    </FieldShell>
  );
});

export interface SelectFieldProps<V extends string> {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  optional?: boolean;
  value: V;
  onValueChange: (value: V) => void;
  /** Every choice, including an empty "Choose…" entry when the field starts unset. */
  options: readonly SelectOption<V>[];
  name?: string;
  disabled?: boolean;
  className?: string;
}

/** A labelled dropdown field: the site's themed select (`@papacambridge/ui/select`), not the native one. */
export function SelectField<V extends string>({
  id,
  label,
  hint,
  error,
  optional,
  value,
  onValueChange,
  options,
  name,
  disabled,
  className = "",
}: SelectFieldProps<V>) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional} labelFocusOnly>
      {(describedBy) => (
        <Select
          id={id}
          className={`ff__control ff__select ${className}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          required={!optional}
          name={name}
          disabled={disabled}
          value={value}
          onValueChange={onValueChange}
          options={options}
        />
      )}
    </FieldShell>
  );
}

export interface TextareaFieldProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id"> {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  optional?: boolean;
}

export const TextareaField = forwardRef<HTMLTextAreaElement, TextareaFieldProps>(function TextareaField(
  { id, label, hint, error, optional, className = "", ...area },
  ref,
) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional}>
      {(describedBy) => (
        <textarea
          ref={ref}
          id={id}
          className={`ff__control ff__area ${className}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          required={!optional}
          {...area}
        />
      )}
    </FieldShell>
  );
});

export interface FormErrorItem {
  /** The field's id: the summary links to it. */
  readonly id: string;
  readonly message: string;
}

/**
 * The list of problems shown above a form after a failed submit. It takes focus (the form moves
 * focus to it), so screen readers hear the count, and each entry moves focus to its field.
 */
export const ErrorSummary = forwardRef<HTMLDivElement, { errors: readonly FormErrorItem[]; title?: string }>(
  function ErrorSummary({ errors, title }, ref) {
    const headingId = useId();
    if (errors.length === 0) return null;
    return (
      <div ref={ref} className="ferr" role="alert" tabIndex={-1} aria-labelledby={headingId}>
        <p className="ferr__h" id={headingId}>
          {title ?? (errors.length === 1 ? "Check 1 field" : `Check ${errors.length} fields`)}
        </p>
        <ul>
          {errors.map((error) => (
            <li key={error.id}>
              <a
                href={`#${error.id}`}
                onClick={(event) => {
                  event.preventDefault();
                  const field = document.getElementById(error.id);
                  field?.focus();
                  field?.scrollIntoView?.({ block: "center" });
                }}
              >
                {error.message}
              </a>
            </li>
          ))}
        </ul>
      </div>
    );
  },
);

/** Focuses an element on the next frame (after React has rendered it). */
export function focusSoon(target: () => HTMLElement | null | undefined) {
  requestAnimationFrame(() => target()?.focus());
}
