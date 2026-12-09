"use client";

import { Select } from "@papacambridge/ui/select";
import { ChevronDown } from "lucide-react";
import type { FacetOption } from "@/data/past-papers";

/**
 * A filter pill backed by the site's themed select (`@papacambridge/ui/select`): the same list on
 * every browser and phone, with full keyboard support. The pill shows the label and the current
 * choice; the choice is the control's value for screen readers, the label its name.
 */
export function FilterSelect<T extends string | number>({
  label,
  allLabel,
  value,
  options,
  onChange,
}: {
  label: string;
  allLabel: string;
  value: T | undefined;
  options: readonly FacetOption<T>[];
  onChange: (value: T | undefined) => void;
}) {
  const current = options.find((option) => option.value === value);
  const items = [
    { value: "", label: allLabel },
    ...options.map((option) => ({ value: String(option.value), label: option.label })),
  ];
  return (
    <Select
      className="fsel"
      data-set={current ? "" : undefined}
      aria-label={label}
      value={value === undefined ? "" : String(value)}
      options={items}
      onValueChange={(raw) => onChange(options.find((option) => String(option.value) === raw)?.value)}
    >
      <span className="fsel__k" aria-hidden="true">
        {label}
      </span>
      <span className="fsel__v">{current?.label ?? allLabel}</span>
      <ChevronDown className="fsel__chev" width={16} height={16} strokeWidth={2} aria-hidden="true" />
    </Select>
  );
}
