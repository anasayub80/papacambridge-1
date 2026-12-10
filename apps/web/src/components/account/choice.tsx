"use client";

import { useRadioGroup } from "@papacambridge/ui";

/** A short single choice as the site's pills (a radio group with arrow keys), for a settings row's end. */
export function Choice<V extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: V;
  options: readonly { readonly value: V; readonly label: string }[];
  onChange: (next: V) => void;
}) {
  const radio = useRadioGroup({ values: options.map((option) => option.value), value, onChange });
  return (
    <div className="acc-choice" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" className="pill-link pill-link--sm" {...radio(option.value)} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}
