"use client";

import { Select as BaseSelect } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "./cn";
import { useOverlayContainer } from "./overlay-container";

export interface SelectOption<V extends string = string> {
  value: V;
  /** The text in the list, also matched by type-ahead. */
  label: string;
  disabled?: boolean;
}

type TriggerAttributes = Omit<
  ComponentPropsWithoutRef<"button">,
  "value" | "defaultValue" | "onChange" | "children" | "disabled" | "form" | "name" | "type"
>;

export interface SelectProps<V extends string = string> extends TriggerAttributes {
  value: V;
  onValueChange: (value: V) => void;
  options: readonly SelectOption<V>[];
  /** Submitted with a form through Base UI's hidden input. */
  name?: string;
  form?: string;
  required?: boolean;
  disabled?: boolean;
  /** Classes for the open list's surface (the trigger takes `className`). */
  popupClassName?: string;
  align?: "start" | "center" | "end";
  /**
   * What the closed control shows. Defaults to the chosen option's label and a chevron. Keep the
   * chosen value in the trigger's text (visible or `sr-only`): screen readers read it as the value.
   */
  children?: ReactNode;
}

const ITEM =
  "flex min-h-11 w-full cursor-pointer select-none items-center gap-3 rounded-[12px] px-3 text-left text-[15px] leading-6 text-text outline-none data-[highlighted]:bg-gray-100 data-[selected]:font-semibold data-[disabled]:cursor-not-allowed data-[disabled]:text-[var(--disabled-text)]";

/**
 * The site's dropdown, in place of the native `<select>` (owner approved, 9 Dec 2026): the same look
 * in every browser and on every device, drawn from theme tokens like `Menu`. Wraps
 * @base-ui/react/select, which supplies the combobox and listbox roles, arrows, Home/End,
 * type-ahead, Enter/Space, Escape and Tab, focus return and a hidden input for forms.
 *
 * The list opens below the control (above it when there is no room), never over it, scrolls past
 * 360px or the space left in the viewport, and has 44px rows. It opens inside the full-screen
 * element when there is one. Each surface styles its own closed control through `className`.
 */
export function Select<V extends string>({
  value,
  onValueChange,
  options,
  name,
  form,
  required,
  disabled,
  className,
  popupClassName,
  align = "start",
  children,
  ...trigger
}: SelectProps<V>) {
  const container = useOverlayContainer();
  const current = options.find((option) => option.value === value);
  return (
    <BaseSelect.Root
      value={value}
      onValueChange={(next) => {
        // Like a native select: choosing the option already chosen changes nothing.
        if (next !== null && next !== value) onValueChange(next as V);
      }}
      items={options}
      name={name}
      form={form}
      required={required}
      disabled={disabled}
    >
      <BaseSelect.Trigger className={className} {...trigger}>
        {children ?? (
          <>
            <span className="min-w-0 flex-1 truncate text-left">{current?.label}</span>
            <BaseSelect.Icon className="flex shrink-0 text-muted transition-transform duration-200 data-[popup-open]:rotate-180">
              <ChevronDown width={16} height={16} strokeWidth={2} aria-hidden="true" />
            </BaseSelect.Icon>
          </>
        )}
      </BaseSelect.Trigger>
      <BaseSelect.Portal container={container}>
        <BaseSelect.Positioner
          alignItemWithTrigger={false}
          side="bottom"
          align={align}
          sideOffset={8}
          collisionPadding={12}
          className="z-[170] outline-none"
        >
          <BaseSelect.Popup
            className={cn(
              "min-w-[max(var(--anchor-width),176px)] max-w-[calc(100vw-24px)]",
              "rounded-[18px] border border-line-2 bg-card text-text shadow-[var(--float-shadow)] outline-none",
              "origin-[var(--transform-origin)] transition-[opacity,transform] duration-150 ease-[var(--ease)]",
              "data-[starting-style]:opacity-0 data-[starting-style]:scale-[0.98]",
              "data-[ending-style]:opacity-0 data-[ending-style]:scale-[0.98]",
              popupClassName,
            )}
          >
            <BaseSelect.List className="max-h-[min(var(--available-height),360px)] scroll-py-1.5 overflow-y-auto overscroll-contain p-1.5 outline-none">
              {options.map((option) => (
                <BaseSelect.Item
                  key={option.value}
                  value={option.value}
                  label={option.label}
                  disabled={option.disabled}
                  className={ITEM}
                >
                  <span className="grid h-5 w-5 shrink-0 place-items-center">
                    <BaseSelect.ItemIndicator>
                      <Check className="h-4 w-4 text-accent-text" strokeWidth={2.2} aria-hidden="true" />
                    </BaseSelect.ItemIndicator>
                  </span>
                  <BaseSelect.ItemText className="min-w-0 flex-1">{option.label}</BaseSelect.ItemText>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
