"use client";

import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { IconButton } from "./button";
import { cn } from "./cn";

export interface ModalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  hideHeader?: boolean;
  placement?: "center" | "drawer-right";
  className?: string;
  children: ReactNode;
}

/**
 * Accessible Dialog / Drawer wrapping @base-ui/react/dialog.
 * Uses solid surface + functional scrim (zero glassmorphism / backdrop-filter),
 * Escape handling, focus trapping, and focus return.
 */
export function ModalDialog({
  open,
  onOpenChange,
  title,
  description,
  hideHeader = false,
  placement = "center",
  className,
  children,
}: ModalDialogProps) {
  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop
          className={cn(
            "fixed inset-0 z-50 bg-[var(--scrim)]",
            "transition-opacity duration-[var(--motion-normal)] ease-[var(--ease)]",
            "data-[starting-style]:opacity-0 data-[ending-style]:opacity-0",
          )}
        />
        <BaseDialog.Popup
          className={cn(
            "fixed z-50 flex flex-col bg-surface text-text border-border shadow-[var(--shadow-elevated)] outline-none",
            "transition-[opacity,transform] duration-[var(--motion-panel)] ease-[var(--ease)]",
            placement === "center" &&
              "left-1/2 top-[8vh] sm:top-[10vh] w-[calc(100vw-24px)] max-w-[640px] max-h-[82vh] -translate-x-1/2 rounded-[var(--radius-lg)] border data-[starting-style]:opacity-0 data-[starting-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[ending-style]:scale-[0.98]",
            placement === "drawer-right" &&
              "inset-y-0 right-0 w-full max-w-[380px] border-l data-[starting-style]:translate-x-full data-[ending-style]:translate-x-full",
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
            <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
              <div className="min-w-0">
                <BaseDialog.Title className="text-[16px] font-semibold tracking-[-0.01em] text-text">
                  {title}
                </BaseDialog.Title>
                {description ? (
                  <BaseDialog.Description className="mt-0.5 text-[13px] text-muted">
                    {description}
                  </BaseDialog.Description>
                ) : null}
              </div>
              <BaseDialog.Close
                render={
                  <IconButton label={`Close ${title}`} size="sm" variant="ghost">
                    <X className="h-[18px] w-[18px]" strokeWidth={1.8} />
                  </IconButton>
                }
              />
            </div>
          )}
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
