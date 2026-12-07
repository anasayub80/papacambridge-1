"use client";

import type { ThemePreference } from "@papacambridge/theme";
import { Monitor, Moon, Sun } from "lucide-react";
import { cn } from "./cn";
import { useRadioGroup } from "./radio-group";

const OPTIONS: ReadonlyArray<{
  value: ThemePreference;
  label: string;
  Icon: typeof Sun;
}> = [
  { value: "system", label: "System", Icon: Monitor },
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
];

const VALUES = OPTIONS.map((option) => option.value);

export interface ThemeSwitchProps {
  preference: ThemePreference;
  onChange: (next: ThemePreference) => void;
  compact?: boolean;
  /** Accessible group name; give each instance on a page a distinct one. */
  label?: string;
  className?: string;
}

export function ThemeSwitch({
  preference,
  onChange,
  compact = false,
  label: groupLabel = "Color theme",
  className,
}: ThemeSwitchProps) {
  const radioProps = useRadioGroup({ values: VALUES, value: preference, onChange });

  return (
    <div
      role="radiogroup"
      aria-label={groupLabel}
      className={cn(
        "inline-flex items-center rounded-[var(--radius-sm)] border border-border bg-raised p-0.5",
        className,
      )}
    >
      {OPTIONS.map(({ value, label, Icon }) => {
        const active = preference === value;
        return (
          <button
            key={value}
            type="button"
            {...radioProps(value)}
            aria-label={`${label} theme`}
            title={`${label} theme`}
            onClick={() => onChange(value)}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-[4px] font-medium cursor-pointer",
              "transition-[background-color,color] duration-[var(--motion-fast)] ease-[var(--ease)]",
              "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus)]",
              compact ? "h-8 w-8" : "h-8 px-2.5 text-[12px]",
              active
                ? "bg-surface text-text shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
                : "text-muted hover:text-text",
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
            {!compact ? <span>{label}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
