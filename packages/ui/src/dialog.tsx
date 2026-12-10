"use client";

import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { IconButton } from "./button";
import { cn } from "./cn";
import { useOverlayContainer } from "./overlay-container";

export interface ModalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  hideHeader?: boolean;
  /** "sheet" is the full-screen phone menu that slides in from the right; "drawer-left" is the
   *  learner portal's navigation drawer on tablets; "bottom-sheet" rises from the bottom edge
   *  (the learner portal's More menu on phones). */
  placement?: "center" | "drawer-right" | "drawer-left" | "sheet" | "bottom-sheet";
  className?: string;
  /** Where focus goes on open (default: the first focusable element) and on close (default: the
   *  control that opened it). Passed to Base UI's Dialog.Popup. */
  initialFocus?: BaseDialog.Popup.Props["initialFocus"];
  finalFocus?: BaseDialog.Popup.Props["finalFocus"];
  children: ReactNode;
}

/**
 * Accessible Dialog / Drawer wrapping @base-ui/react/dialog.
 * Uses solid surface + functional scrim (zero glassmorphism / backdrop-filter),
 * Escape handling, focus trapping, and focus return. Opens inside the full-screen element when
 * there is one.
 */
export function ModalDialog({
  open,
  onOpenChange,
  title,
  description,
  hideHeader = false,
  placement = "center",
  className,
  initialFocus,
  finalFocus,
  children,
}: ModalDialogProps) {
  const container = useOverlayContainer();
  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      <BaseDialog.Portal container={container}>
        <BaseDialog.Backdrop
          className={cn(
            "fixed inset-0 z-[140] bg-[var(--scrim)]",
            placement === "sheet" && "hidden",
            "transition-opacity duration-[var(--motion-normal)] ease-[var(--ease)]",
            "data-[starting-style]:opacity-0 data-[ending-style]:opacity-0",
          )}
        />
        <BaseDialog.Popup
          initialFocus={initialFocus}
          finalFocus={finalFocus}
          className={cn(
            "fixed z-[150] flex flex-col text-text outline-none",
            "transition-[opacity,transform,translate,scale] duration-300 ease-[var(--ease)]",
            placement === "center" &&
              "left-1/2 top-[8vh] sm:top-[10vh] w-[calc(100vw-24px)] max-w-[680px] max-h-[82vh] -translate-x-1/2 rounded-[20px] border border-line-2 bg-card shadow-[var(--float-shadow)] data-[starting-style]:opacity-0 data-[starting-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[ending-style]:scale-[0.98]",
            placement === "drawer-right" &&
              "inset-y-0 right-0 w-full max-w-[400px] border-l border-line bg-card shadow-[var(--float-shadow)] data-[starting-style]:translate-x-full data-[ending-style]:translate-x-full",
            placement === "drawer-left" &&
              "inset-y-0 left-0 w-[min(320px,86vw)] border-r border-line bg-bg shadow-[var(--float-shadow)] data-[starting-style]:-translate-x-full data-[ending-style]:-translate-x-full",
            placement === "sheet" &&
              "inset-0 bg-bg data-[starting-style]:translate-x-full data-[ending-style]:translate-x-full",
            placement === "bottom-sheet" &&
              "inset-x-0 bottom-0 max-h-[88dvh] rounded-t-[24px] border-t border-line-2 bg-card shadow-[var(--float-shadow)] data-[starting-style]:translate-y-full data-[ending-style]:translate-y-full",
            className,
          )}
        >
          {hideHeader ? (
            <>
              <BaseDialog.Title className="sr-only">{title}</BaseDialog.Title>
              {description ? (
                <BaseDialog.Description className="sr-only">
                  {description}
                </BaseDialog.Description>
              ) : null}
            </>
          ) : (
            <div className="flex items-start justify-between gap-4 border-b border-line-2 px-6 py-5">
              <div className="min-w-0">
                <BaseDialog.Title className="text-[20px] leading-7 font-medium tracking-[-0.25px] text-text">
                  {title}
                </BaseDialog.Title>
                {description ? (
                  <BaseDialog.Description className="mt-0.5 text-[14px] text-muted">
                    {description}
                  </BaseDialog.Description>
                ) : null}
              </div>
              <BaseDialog.Close
                render={
                  <IconButton label={`Close ${title}`} variant="ghost">
                    <X className="h-[18px] w-[18px]" strokeWidth={1.8} />
                  </IconButton>
                }
              />
            </div>
          )}
          <div className={cn("min-h-0 flex-1", placement === "sheet" ? "flex flex-col" : "overflow-y-auto")}>
            {children}
          </div>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
