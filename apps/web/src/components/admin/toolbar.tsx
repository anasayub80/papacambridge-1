"use client";

import { Select, type SelectOption } from "@papacambridge/ui/select";
import { ChevronDown, Search } from "lucide-react";
import { useId } from "react";

/*
 * The list toolbar (Phase 1C.1D): a search field and filters on the shared themed Select. The page
 * keeps the values (in the address bar); these only draw and report them.
 */

export function SearchField({ label, placeholder, value, onChange }: { label: string; placeholder: string; value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div className="afield-search">
      <Search width={16} height={16} strokeWidth={2} aria-hidden="true" />
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <input id={id} type="search" placeholder={placeholder} value={value} autoComplete="off" spellCheck={false} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

/** A filter on the shared Select: its name, then the chosen value, both read out. */
export function FilterSelect<V extends string>({ label, value, onChange, options }: { label: string; value: V; onChange: (value: V) => void; options: readonly SelectOption<V>[] }) {
  const chosen = options.find((option) => option.value === value)?.label ?? "";
  return (
    <Select value={value} onValueChange={onChange} options={options} className="afilter">
      <span className="afilter__k">{label}:</span>
      <b style={{ fontWeight: 600 }}>{chosen}</b>
      <ChevronDown className="afilter__chev" width={16} height={16} strokeWidth={2} aria-hidden="true" />
    </Select>
  );
}
