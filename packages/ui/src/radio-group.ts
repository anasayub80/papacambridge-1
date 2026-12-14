"use client";

import { useRef, type KeyboardEvent } from "react";

export interface RadioItemProps {
  role: "radio";
  "aria-checked": boolean;
  tabIndex: 0 | -1;
  ref: (node: HTMLElement | null) => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}

const NEXT_KEYS = new Set(["ArrowRight", "ArrowDown"]);
const PREV_KEYS = new Set(["ArrowLeft", "ArrowUp"]);

/**
 * WAI-ARIA radio group keyboard behavior for any single-choice control
 * (one Tab stop on the checked item; Arrow keys, Home and End move and select).
 * Spread the returned props onto each option inside an element with role="radiogroup"
 * and an accessible name. Clicks keep working through the option's own onClick.
 */
export function useRadioGroup<T extends string>({
  values,
  value,
  onChange,
}: {
  values: readonly T[];
  /** Null while nothing is chosen yet: no option is checked and the first one takes the Tab stop. */
  value: T | null;
  onChange: (next: T) => void;
}): (item: T) => RadioItemProps {
  const nodes = useRef(new Map<T, HTMLElement>());
  const tabStop = value !== null && values.includes(value) ? value : values[0];

  return (item: T): RadioItemProps => ({
    role: "radio",
    "aria-checked": item === value,
    tabIndex: item === tabStop ? 0 : -1,
    ref: (node) => {
      if (node) nodes.current.set(item, node);
      else nodes.current.delete(item);
    },
    onKeyDown: (event) => {
      const index = values.indexOf(item);
      let nextIndex: number;
      if (NEXT_KEYS.has(event.key)) nextIndex = (index + 1) % values.length;
      else if (PREV_KEYS.has(event.key)) nextIndex = (index - 1 + values.length) % values.length;
      else if (event.key === "Home") nextIndex = 0;
      else if (event.key === "End") nextIndex = values.length - 1;
      else return;

      event.preventDefault();
      const next = values[nextIndex];
      if (next === undefined) return;
      onChange(next);
      nodes.current.get(next)?.focus();
    },
  });
}
