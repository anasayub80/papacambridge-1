"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { useRef, type ReactNode } from "react";
import { buttonClasses } from "./button";
import { cn } from "./cn";
import { useOverlayContainer } from "./overlay-container";

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  /** The confirming button's words, a verb that says what happens ("Archive", "Discard"). */
  confirmLabel: string;
  cancelLabel?: string;
  /** Destructive actions draw the confirm button in the danger colour. */
  tone?: "default" | "danger";
  /** The action is running: both buttons wait and the dialog stays open. */
  busy?: boolean;
  /** Why the last attempt failed, shown above the buttons and read out. */
  error?: string | null;
  onConfirm: () => void;
}

/**
 * A confirmation wrapping @base-ui/react/alert-dialog (role "alertdialog"): focus starts on Cancel,
 * so Enter never confirms by accident; Escape and Cancel close it, and focus returns to the control
 * that opened it. Outside clicks do not dismiss it. Solid surface and scrim, no blur. A bottom sheet
 * on narrow phones. It stacks above side panels and other dialogs, so it can confirm closing them.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "default",
  busy = false,
  error,
  onConfirm,
}: ConfirmDialogProps) {
  const container = useOverlayContainer();
  const cancel = useRef<HTMLButtonElement>(null);
  return (
    <AlertDialog.Root open={open} onOpenChange={(next) => (busy ? undefined : onOpenChange(next))}>
      <AlertDialog.Portal container={container}>
        <AlertDialog.Backdrop className="fixed inset-0 z-[175] bg-[var(--scrim)] transition-opacity duration-[var(--motion-normal)] ease-[var(--ease)] data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
        <AlertDialog.Popup
          initialFocus={cancel}
          className={cn(
            "fixed z-[180] flex flex-col bg-card p-6 text-text shadow-[var(--float-shadow)] outline-none",
            "inset-x-0 bottom-0 rounded-t-[20px] border-t border-line-2",
            "sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[min(440px,calc(100vw-32px))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[20px] sm:border",
            "transition-[opacity,scale] duration-200 ease-[var(--ease)] data-[starting-style]:scale-[0.98] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0",
          )}
        >
          <AlertDialog.Title className="text-[20px] leading-7 font-semibold tracking-[-0.2px]">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-[15px] leading-[22px] text-muted">{description}</AlertDialog.Description>
          {error ? (
            <p role="alert" className="mt-4 rounded-[12px] bg-[var(--danger-tint)] px-3.5 py-2.5 text-[14px] font-medium text-[var(--danger)]">
              {error}
            </p>
          ) : null}
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <AlertDialog.Close ref={cancel} disabled={busy} className={buttonClasses({ variant: "outline", size: "md" })}>
              {cancelLabel}
            </AlertDialog.Close>
            <button
              type="button"
              disabled={busy}
              aria-busy={busy || undefined}
              onClick={onConfirm}
              className={buttonClasses({ variant: tone === "danger" ? "danger" : "accent", size: "md" })}
            >
              {busy ? `${confirmLabel}…` : confirmLabel}
            </button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
