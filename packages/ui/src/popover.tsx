"use client";

import { Popover as BasePopover } from "@base-ui/react/popover";
import type { ReactElement, ReactNode } from "react";
import { cn } from "./cn";
import { useOverlayContainer } from "./overlay-container";

export interface NavPopoverProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger: ReactElement;
  align?: "start" | "center" | "end";
  sideOffset?: number;
  className?: string;
  children: ReactNode;
}

/**
 * Click/keyboard-activated accessible Popover wrapping @base-ui/react/popover.
 * Viewport-clamped, Escape-dismissible, solid neutral surface (no hover-only menus).
 */
export function NavPopover({
  open,
  onOpenChange,
  trigger,
  align = "start",
  sideOffset = 8,
  className,
  children,
}: NavPopoverProps) {
  const container = useOverlayContainer();
  return (
    <BasePopover.Root open={open} onOpenChange={onOpenChange}>
      <BasePopover.Trigger render={trigger} />
      <BasePopover.Portal container={container}>
        <BasePopover.Positioner
          align={align}
          sideOffset={sideOffset}
          collisionPadding={12}
          className="z-[120]"
        >
          <BasePopover.Popup
            className={cn(
              "max-h-[min(84vh,640px)] max-w-[calc(100vw-24px)] overflow-y-auto",
              "rounded-[20px] border border-line-2 bg-card text-text shadow-[var(--float-shadow)] outline-none",
              "origin-[var(--transform-origin)] transition-[opacity,transform] duration-200 ease-[var(--ease)]",
              "data-[starting-style]:opacity-0 data-[starting-style]:-translate-y-1 data-[starting-style]:scale-[0.98]",
              "data-[ending-style]:opacity-0 data-[ending-style]:-translate-y-1 data-[ending-style]:scale-[0.98]",
              className,
            )}
          >
            {children}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}
