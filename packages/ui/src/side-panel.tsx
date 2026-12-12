"use client";

import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { IconButton } from "./button";
import { cn } from "./cn";
import { useOverlayContainer } from "./overlay-container";

export interface SidePanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** A line under the title (status, type, subject). */
  meta?: ReactNode;
  /** Sits between the header and the scrolling body (for example tabs). */
  toolbar?: ReactNode;
  /** Sticky actions at the bottom. */
  footer?: ReactNode;
  /** Where focus goes on close (default: the control that opened it). */
  finalFocus?: BaseDialog.Popup.Props["finalFocus"];
  className?: string;
  children: ReactNode;
}

/**
 * A detail panel from the right edge (480px; the whole screen on phones) wrapping
 * @base-ui/react/dialog: modal, focus trapped and returned, Escape and the scrim close it. The
 * caller decides what closing means (for example asking about unsaved changes first) through
 * `onOpenChange`. Solid surface and scrim, no blur.
 */
export function SidePanel({ open, onOpenChange, title, meta, toolbar, footer, finalFocus, className, children }: SidePanelProps) {
  const container = useOverlayContainer();
  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      <BaseDialog.Portal container={container}>
        <BaseDialog.Backdrop className="fixed inset-0 z-[140] bg-[var(--scrim)] transition-opacity duration-[var(--motion-normal)] ease-[var(--ease)] data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
        <BaseDialog.Popup
          finalFocus={finalFocus}
          className={cn(
            "fixed inset-y-0 right-0 z-[150] flex w-full flex-col bg-card text-text shadow-[var(--float-shadow)] outline-none sm:w-[min(480px,100vw)] sm:border-l sm:border-line-2",
            "transition-[translate,opacity] duration-[var(--motion-panel)] ease-[var(--ease)] data-[starting-style]:translate-x-full data-[ending-style]:translate-x-full",
            className,
          )}
        >
          <div className="flex items-start gap-3 px-6 pt-5 pr-4">
            <BaseDialog.Title className="min-w-0 flex-1 text-[20px] leading-7 font-semibold tracking-[-0.2px]">{title}</BaseDialog.Title>
            <BaseDialog.Close
              render={
                <IconButton label="Close details" variant="ghost">
                  <X className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
                </IconButton>
              }
            />
          </div>
          {meta ? <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-6 pt-1.5 text-[13px] text-muted">{meta}</div> : null}
          {toolbar ? <div className="mt-3.5 px-4">{toolbar}</div> : null}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-4 pb-6">{children}</div>
          {footer ? <div className="flex flex-wrap items-center gap-2 border-t border-line-2 px-6 py-3.5">{footer}</div> : null}
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
