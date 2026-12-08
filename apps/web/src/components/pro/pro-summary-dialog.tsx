"use client";

import { returnLabel, type DurationId, type SampleAccess } from "@/data/pro";
import { routes } from "@/lib/routes";
import { ModalDialog } from "@papacambridge/ui";
import { Info } from "lucide-react";
import Link from "next/link";
import { AccessSummary } from "./access-summary";
import { useReturnPath } from "./return-to-study";

export interface ProSummaryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  duration: DurationId;
  /** Extension prototype: the sample pass being extended or bought again. */
  current?: SampleAccess | null;
  mode?: "new" | "extend" | "again";
}

const TITLES = {
  new: "Review your Pro access",
  extend: "Review your extension",
  again: "Review buying Pro again",
} as const;

/**
 * A labelled prototype summary in place of checkout: what was chosen, the one-time payment and the
 * dates. Payment is never offered: the button is disabled with the reason beside it, and nothing
 * is collected. Closing returns focus to the button that opened it.
 */
export function ProSummaryDialog({ open, onOpenChange, duration, current = null, mode = "new" }: ProSummaryDialogProps) {
  const back = useReturnPath();
  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title={TITLES[mode]}
      description="Prototype summary · no payment is taken"
      className="max-w-[560px]!"
    >
      <div className="psum">
        <AccessSummary duration={duration} current={current} mode={mode} />
        <p className="note psum__note">
          <Info width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
          <span>
            Sample dates count from 8 December 2026, the prototype&rsquo;s fixed &ldquo;today&rdquo;. Prices, currency and
            the exact start and end rules are not decided.
          </span>
        </p>
        <div className="psum__pay">
          <button type="button" className="btn btn--primary btn--block" disabled aria-describedby="psum-why">
            Continue to payment
          </button>
          <p id="psum-why" className="sample-note">
            Payment isn&rsquo;t available in this prototype. No card or account details are asked for, and no access is
            granted.
          </p>
        </div>
        <div className="psum__actions">
          <button type="button" className="btn btn--outline btn--md" onClick={() => onOpenChange(false)}>
            {mode === "new" ? "Change duration" : "Back to access"}
          </button>
          {back ? (
            <Link href={back} className="btn btn--neutral btn--md">
              {returnLabel(back)}
            </Link>
          ) : (
            <Link href={routes.boards()} className="btn btn--neutral btn--md">
              Keep studying
            </Link>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
