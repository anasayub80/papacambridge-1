"use client";

import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import type { ReactNode } from "react";
import { cn } from "./cn";

export interface TabItem<V extends string = string> {
  value: V;
  label: string;
  /** A count shown after the label (for example items waiting in a queue). */
  count?: number;
}

export interface TabsProps<V extends string = string> {
  value: V;
  onValueChange: (value: V) => void;
  items: readonly TabItem<V>[];
  /** The tab list's accessible name. */
  label: string;
  /** The active tab's content; the other panels stay empty until chosen. */
  children: ReactNode;
  className?: string;
  listClassName?: string;
}

/**
 * Tabs wrapping @base-ui/react/tabs: one Tab stop, arrows, Home and End move between tabs and
 * choose them (automatic activation), and each tab names its panel. An underline marks the active
 * tab; counts are part of the tab's name ("Needs review, 7"). Drawn from theme tokens only.
 */
export function Tabs<V extends string>({ value, onValueChange, items, label, children, className, listClassName }: TabsProps<V>) {
  return (
    <BaseTabs.Root value={value} onValueChange={(next) => onValueChange(next as V)} className={className}>
      <BaseTabs.List
        aria-label={label}
        activateOnFocus
        className={cn(
          "flex gap-1 overflow-x-auto border-b border-line-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          listClassName,
        )}
      >
        {items.map((item) => (
          <BaseTabs.Tab
            key={item.value}
            value={item.value}
            className={cn(
              "relative inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-t-[8px] px-3 text-[14px] font-semibold text-muted outline-none",
              "transition-colors duration-[var(--motion-fast)] hover:text-text",
              // outline-none sets Tailwind 4's --tw-outline-style to none, which outline-2 then reads: name the
              // style on focus, or the ring never draws (1D.7 PQA-014, as the Checkbox's PQA-006; WCAG 2.4.7).
              "focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-[var(--focus)]",
              "data-[active]:text-text",
              "after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full after:bg-accent after:opacity-0 after:transition-opacity after:duration-[var(--motion-fast)] data-[active]:after:opacity-100",
            )}
          >
            {item.label}
            {item.count !== undefined ? (
              <span className="rounded-full bg-gray-100 px-2 text-(length:--type-min) leading-[18px] font-semibold text-muted">
                <span className="sr-only">, </span>
                {item.count}
              </span>
            ) : null}
          </BaseTabs.Tab>
        ))}
      </BaseTabs.List>
      {items.map((item) => (
        // The open panel is a Tab stop (Base UI gives it tabIndex 0), so it shows focus too (PQA-014, found by its
        // keyboard check). Outside its edge, as the Checkbox's, so the ring never crosses text that starts at the edge.
        <BaseTabs.Panel
          key={item.value}
          value={item.value}
          className="rounded-[8px] outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
        >
          {item.value === value ? children : null}
        </BaseTabs.Panel>
      ))}
    </BaseTabs.Root>
  );
}
