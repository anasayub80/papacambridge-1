"use client";

import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import { Check, Minus } from "lucide-react";
import { cn } from "./cn";

export interface CheckboxProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** Some, not all, of a group are checked (a "select all" box). Read out as "mixed". */
  indeterminate?: boolean;
  /** The accessible name when there is no visible label (for example a table row). */
  "aria-label"?: string;
  "aria-describedby"?: string;
  id?: string;
  name?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Checkbox wrapping @base-ui/react/checkbox: Space toggles it, the mixed state is announced, and a
 * hidden input carries it in forms. A 20px box with a 44px hit area from its row or label.
 */
export function Checkbox({ checked, onCheckedChange, indeterminate = false, className, ...props }: CheckboxProps) {
  return (
    <BaseCheckbox.Root
      checked={checked}
      indeterminate={indeterminate}
      onCheckedChange={(next) => onCheckedChange(next)}
      className={cn(
        "inline-grid h-5 w-5 shrink-0 cursor-pointer place-items-center rounded-[6px] border border-[var(--control-line)] bg-card text-on-accent outline-none",
        "transition-[background-color,border-color] duration-[var(--motion-fast)]",
        // outline-none sets Tailwind 4's --tw-outline-style to none, which outline-2 then reads: name the
        // style on focus, or the ring never draws (1D.7 PQA-006, WCAG 2.4.7).
        "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]",
        "data-[checked]:border-accent data-[checked]:bg-accent data-[indeterminate]:border-accent data-[indeterminate]:bg-accent",
        "data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
        className,
      )}
      {...props}
    >
      <BaseCheckbox.Indicator className="flex data-[unchecked]:hidden">
        {indeterminate ? (
          <Minus className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
        ) : (
          <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
        )}
      </BaseCheckbox.Indicator>
    </BaseCheckbox.Root>
  );
}
