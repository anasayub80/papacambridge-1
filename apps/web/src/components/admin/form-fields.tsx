"use client";

import { Checkbox } from "@papacambridge/ui/checkbox";
import { Select, type SelectOption } from "@papacambridge/ui/select";
import { useId, type ReactNode } from "react";

/*
 * Admin form fields (Phase 1C.1D): a visible label, an optional hint and an error linked to the
 * control by aria-describedby, and aria-invalid while the error shows. Small and specific on
 * purpose: no form builder. Errors are announced where they appear (role="alert").
 */

function describedBy(...ids: (string | false | null | undefined)[]): string | undefined {
  const value = ids.filter(Boolean).join(" ");
  return value || undefined;
}

function Hint({ id, children }: { id: string; children?: ReactNode }) {
  return children ? (
    <span className="afld__hint" id={id}>
      {children}
    </span>
  ) : null;
}

function FieldError({ id, children }: { id: string; children?: ReactNode }) {
  return children ? (
    <span className="afld__error" id={id} role="alert">
      {children}
    </span>
  ) : null;
}

export function TextareaField({
  label,
  value,
  onChange,
  hint,
  error,
  required,
  rows = 5,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: ReactNode;
  error?: string | null;
  required?: boolean;
  rows?: number;
}) {
  const id = useId();
  return (
    <div className="afld">
      <label className="afld__label" htmlFor={id}>
        {label}
        {required ? <span className="sr-only"> (required)</span> : null}
      </label>
      <textarea
        id={id}
        className="afld__control"
        rows={rows}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(hint ? `${id}-hint` : null, error ? `${id}-error` : null)}
        onChange={(event) => onChange(event.target.value)}
      />
      <Hint id={`${id}-hint`}>{hint}</Hint>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

export function SelectField<V extends string>({
  label,
  value,
  onChange,
  options,
  hint,
  error,
}: {
  label: string;
  value: V;
  onChange: (value: V) => void;
  options: readonly SelectOption<V>[];
  hint?: ReactNode;
  error?: string | null;
}) {
  const id = useId();
  return (
    <div className="afld">
      <span className="afld__label" id={`${id}-label`}>
        {label}
      </span>
      <Select
        value={value}
        onValueChange={onChange}
        options={options}
        className="afld__control afld__select"
        aria-labelledby={`${id}-label`}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(hint ? `${id}-hint` : null, error ? `${id}-error` : null)}
      />
      <Hint id={`${id}-hint`}>{hint}</Hint>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

/** One choice from a few, as native radios in a fieldset (arrows move, the legend names the group). */
export function RadioGroupField<V extends string>({
  legend,
  name,
  value,
  onChange,
  options,
  hint,
  error,
}: {
  legend: string;
  name: string;
  value: V | null;
  onChange: (value: V) => void;
  options: readonly { value: V; label: string }[];
  hint?: ReactNode;
  error?: string | null;
}) {
  const id = useId();
  return (
    <fieldset className="afld" aria-describedby={describedBy(hint ? `${id}-hint` : null, error ? `${id}-error` : null)}>
      <legend className="afld__label" style={{ marginBottom: 6 }}>
        {legend}
      </legend>
      <div className="achoices">
        {options.map((option) => (
          <label className="achoice" key={option.value}>
            <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} />
            {option.label}
          </label>
        ))}
      </div>
      <Hint id={`${id}-hint`}>{hint}</Hint>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </fieldset>
  );
}

export function CheckboxField({
  label,
  checked,
  onChange,
  hint,
  error,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: ReactNode;
  error?: string | null;
}) {
  const id = useId();
  return (
    <div className="afld">
      <div className="acheck">
        <Checkbox id={id} checked={checked} onCheckedChange={onChange} aria-describedby={describedBy(hint ? `${id}-hint` : null, error ? `${id}-error` : null)} />
        <label htmlFor={id}>{label}</label>
      </div>
      <Hint id={`${id}-hint`}>{hint}</Hint>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}
