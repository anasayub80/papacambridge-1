"use client";

import type { ThemePreference } from "@papacambridge/theme";
import { Monitor, Moon, Sun } from "lucide-react";
import type { MouseEvent } from "react";
import { cn } from "./cn";
import { useRadioGroup } from "./radio-group";

const OPTIONS: ReadonlyArray<{
  value: ThemePreference;
  label: string;
  Icon: typeof Sun;
}> = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
];

const VALUES = OPTIONS.map((option) => option.value);

export interface ThemeSwitchProps {
  preference: ThemePreference;
  /** `origin` is the click point, for the circular theme reveal. */
  onChange: (next: ThemePreference, origin?: { x: number; y: number }) => void;
  compact?: boolean;
  /** Fill the row, the three options in equal parts (narrow sheets). */
  fill?: boolean;
  /** Accessible group name; give each instance on a page a distinct one. */
  label?: string;
  className?: string;
}

/** Light / Dark / System segmented pill (the footer and phone-menu theme control). */
export function ThemeSwitch({
  preference,
  onChange,
  compact = false,
  fill = false,
  label: groupLabel = "Color theme",
  className,
}: ThemeSwitchProps) {
  const radioProps = useRadioGroup({ values: VALUES, value: preference, onChange: (next) => onChange(next) });

  return (
    <div
      role="radiogroup"
      aria-label={groupLabel}
      className={cn("rounded-full border border-line bg-card p-1", fill ? "flex w-full" : "inline-flex", className)}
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
            onClick={(event: MouseEvent) => onChange(value, { x: event.clientX, y: event.clientY })}
            className={cn(
              "inline-flex h-[34px] items-center justify-center gap-1.5 rounded-full text-[14px] cursor-pointer",
              "transition-[background-color,color] duration-200",
              "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus)]",
              compact ? "w-[34px]" : fill ? "min-w-0 flex-1 px-2" : "px-3.5",
              active
                ? "bg-accent-tint text-accent-deep-text font-semibold"
                : "text-muted hover:text-text",
            )}
          >
            <Icon className="h-[15px] w-[15px] shrink-0" strokeWidth={2} aria-hidden="true" />
            {!compact ? <span>{label}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
