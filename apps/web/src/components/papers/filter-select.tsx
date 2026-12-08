"use client";

import { ChevronDown } from "lucide-react";
import type { FacetOption } from "@/data/past-papers";

/**
 * A filter pill backed by a native select: the system picker on phones, full keyboard support
 * everywhere. The visible pill shows the label and the current choice; the select itself sits on
 * top, transparent, so the whole pill opens it.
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
  return (
    <span className="fsel" data-set={current ? "" : undefined}>
      <span className="fsel__k" aria-hidden="true">
        {label}
      </span>
      <span className="fsel__v" aria-hidden="true">
        {current?.label ?? allLabel}
      </span>
      <ChevronDown className="fsel__chev" width={16} height={16} strokeWidth={2} aria-hidden="true" />
      <select
        aria-label={label}
        value={value === undefined ? "" : String(value)}
        onChange={(event) => {
          const raw = event.target.value;
          const match = options.find((option) => String(option.value) === raw);
          onChange(match?.value);
        }}
      >
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={String(option.value)} value={String(option.value)}>
            {option.label}
          </option>
        ))}
      </select>
    </span>
  );
}
