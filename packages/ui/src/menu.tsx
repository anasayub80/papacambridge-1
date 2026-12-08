"use client";

import { Menu as BaseMenu } from "@base-ui/react/menu";
import { Check } from "lucide-react";
import type { ReactElement, ReactNode } from "react";
import { cn } from "./cn";
import { useOverlayContainer } from "./overlay-container";

export interface MenuProps {
  trigger: ReactElement;
  align?: "start" | "center" | "end";
  side?: "top" | "bottom";
  className?: string;
  children: ReactNode;
}

const ITEM =
  "flex min-h-11 w-full cursor-pointer select-none items-center gap-3 rounded-[12px] px-3 text-left text-[15px] leading-6 text-text outline-none data-[highlighted]:bg-gray-100 data-[disabled]:cursor-not-allowed data-[disabled]:text-[var(--disabled-text)] [&>svg]:shrink-0 [&>svg]:text-muted";

/**
 * Overflow / action menu wrapping @base-ui/react/menu: roving focus, typeahead, Escape and
 * outside-click dismissal, focus return. Solid neutral surface, same as NavPopover. Opens inside
 * the full-screen element when there is one.
 */
export function Menu({ trigger, align = "end", side = "bottom", className, children }: MenuProps) {
  const container = useOverlayContainer();
  return (
    <BaseMenu.Root>
      <BaseMenu.Trigger render={trigger} />
      <BaseMenu.Portal container={container}>
        <BaseMenu.Positioner align={align} side={side} sideOffset={8} collisionPadding={12} className="z-[160]">
          <BaseMenu.Popup
            className={cn(
              "max-h-[min(80vh,560px)] w-[min(300px,calc(100vw-24px))] overflow-y-auto p-1.5",
              "rounded-[18px] border border-line-2 bg-card text-text shadow-[var(--float-shadow)] outline-none",
              "origin-[var(--transform-origin)] transition-[opacity,transform] duration-150 ease-[var(--ease)]",
              "data-[starting-style]:opacity-0 data-[starting-style]:scale-[0.98]",
              "data-[ending-style]:opacity-0 data-[ending-style]:scale-[0.98]",
              className,
            )}
          >
            {children}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}

export function MenuItem({
  onClick,
  disabled,
  closeOnClick = true,
  children,
}: {
  onClick?: () => void;
  disabled?: boolean;
  closeOnClick?: boolean;
  children: ReactNode;
}) {
  return (
    <BaseMenu.Item className={ITEM} onClick={onClick} disabled={disabled} closeOnClick={closeOnClick}>
      {children}
    </BaseMenu.Item>
  );
}

/** A link (for example a file download) that keeps native link behaviour. */
export function MenuLinkItem({ href, download, children }: { href: string; download?: string; children: ReactNode }) {
  return (
    <BaseMenu.LinkItem className={ITEM} href={href} download={download} closeOnClick>
      {children}
    </BaseMenu.LinkItem>
  );
}

export function MenuCheckboxItem({
  checked,
  onCheckedChange,
  children,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <BaseMenu.CheckboxItem className={ITEM} checked={checked} onCheckedChange={onCheckedChange} closeOnClick={false}>
      <span className="grid h-5 w-5 place-items-center rounded-[6px] border border-line">
        <BaseMenu.CheckboxItemIndicator>
          <Check className="h-4 w-4 text-accent-text" strokeWidth={2.2} aria-hidden="true" />
        </BaseMenu.CheckboxItemIndicator>
      </span>
      <span className="min-w-0 flex-1">{children}</span>
    </BaseMenu.CheckboxItem>
  );
}

export function MenuRadioGroup<T extends string>({
  label,
  value,
  onValueChange,
  options,
}: {
  label: string;
  value: T;
  onValueChange: (value: T) => void;
  options: ReadonlyArray<{ value: T; label: string }>;
}) {
  return (
    <BaseMenu.Group>
      <BaseMenu.GroupLabel className="px-3 pb-1 pt-2 text-[13px] font-medium text-muted">{label}</BaseMenu.GroupLabel>
      <BaseMenu.RadioGroup value={value} onValueChange={(next) => onValueChange(next as T)}>
        {options.map((option) => (
          <BaseMenu.RadioItem key={option.value} value={option.value} className={ITEM} closeOnClick={false}>
            <span className="grid h-5 w-5 place-items-center">
              <BaseMenu.RadioItemIndicator>
                <Check className="h-4 w-4 text-accent-text" strokeWidth={2.2} aria-hidden="true" />
              </BaseMenu.RadioItemIndicator>
            </span>
            <span className="min-w-0 flex-1">{option.label}</span>
          </BaseMenu.RadioItem>
        ))}
      </BaseMenu.RadioGroup>
    </BaseMenu.Group>
  );
}

export function MenuSeparator() {
  return <BaseMenu.Separator className="mx-2 my-1.5 h-px bg-line-2" />;
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <div className="px-3 pb-1 pt-2 text-[13px] font-medium text-muted">{children}</div>;
}
