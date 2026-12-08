"use client";

import { formatDay, proposedNewEnd, type DurationId, type SampleAccess } from "@/data/pro";
import { ModalDialog } from "@papacambridge/ui";
import { useState } from "react";
import { AccessSummary } from "./access-summary";
import { DurationPicker } from "./duration-picker";

export interface ExtendDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The sample pass: running (extend) or ended (buy again). */
  access: SampleAccess;
  mode: "extend" | "again";
}

/**
 * Manual extension or repurchase, as a labelled prototype: pick a sample duration, see the dates
 * it would give under the proposed rule, and stop before payment (disabled, with the reason).
 */
export function ExtendDialog({ open, onOpenChange, access, mode }: ExtendDialogProps) {
  const [duration, setDuration] = useState<DurationId>(access.duration);
  const extending = mode === "extend";
  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title={extending ? "Extend your Pro access" : "Buy Pro again"}
      description="Prototype · no payment is taken"
      className="max-w-[560px]!"
    >
      <div className="pacc-ext">
        <p>
          {extending
            ? `Your access ends on ${formatDay(access.end)}. An extension only happens when you choose one.`
            : `Your access ended on ${formatDay(access.end)}. Buying again starts a new fixed period.`}
        </p>
        <DurationPicker
          variant="rows"
          value={duration}
          onChange={setDuration}
          label={extending ? "Extension duration" : "Access duration"}
          detail={(id) => `Would end ${formatDay(proposedNewEnd(access, id).end)} · proposed rule`}
        />
        <AccessSummary duration={duration} current={access} mode={mode} />
        <div className="psum__pay">
          <button type="button" className="btn btn--primary btn--block" disabled aria-describedby="extend-why">
            Continue to payment
          </button>
          <p id="extend-why" className="sample-note">
            Payment isn&rsquo;t available in this prototype. Nothing is charged and no access changes.
          </p>
        </div>
        <div className="psum__actions">
          <button type="button" className="btn btn--outline btn--md" onClick={() => onOpenChange(false)}>
            Back to access
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
