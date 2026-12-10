"use client";

import {
  describeAccess,
  hasProAccess,
  packageAvailability,
  PRO_PACKAGES,
  purchasablePackages,
  SAMPLE_TODAY,
  type SessionPass,
} from "@/data/pro-sessions";
import { formatDay } from "@/lib/calendar-date";
import { ModalDialog } from "@papacambridge/ui";
import { useState } from "react";
import { AccessSummary } from "./access-summary";
import { ProCartAction } from "./pro-summary-dialog";
import { ClosedSessions, SessionPicker } from "./session-picker";

export interface SessionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The student's sample pass: running (active or ending soon) or ended. */
  access: SessionPass;
  today?: string;
  /** What the close button says, e.g. "Back to access". */
  closeLabel?: string;
  /** The session chosen when it opens (1B.10: a session's own Choose button); else the first on sale. */
  initialId?: string | null;
}

/** Why buying is held while a pass runs: overlaps and early repurchase are open questions. */
export const RUNNING_PASS_REASON =
  "Buying another session while your pass is still running isn’t decided yet (overlaps, early repurchase and stacking are open questions), so this prototype stops here. Nothing is added to your current pass.";

/**
 * Choosing another exam session, as a labelled prototype: the sessions on sale, each with its own
 * last day; the ones that aren't, with the reason; and what the chosen one would give. It never
 * extends or changes the current pass. An ended pass can go on to the demo cart; a running one
 * stops before the cart, with the reason.
 */
export function SessionDialog({ open, onOpenChange, access, today = SAMPLE_TODAY, closeLabel = "Back to access", initialId = null }: SessionDialogProps) {
  const info = describeAccess(access, today);
  const running = hasProAccess(info.state);
  const onSale = purchasablePackages(today).filter((pkg) => pkg.id !== access.packageId);
  const closed = PRO_PACKAGES.filter((pkg) => {
    const availability = packageAvailability(pkg, today);
    if (availability === "on-sale" || availability === "withdrawn") return false;
    return pkg.id === access.packageId || availability !== "access-ended";
  });
  const current = PRO_PACKAGES.find((pkg) => pkg.id === access.packageId && packageAvailability(pkg, today) === "on-sale");
  const [chosenId, setChosenId] = useState<string | null>(onSale.find((pkg) => pkg.id === initialId)?.id ?? onSale[0]?.id ?? null);
  const chosen = onSale.find((pkg) => pkg.id === chosenId) ?? onSale[0] ?? null;

  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title={running ? "Choose another session" : "Choose your exam session"}
      description="Prototype · no payment is taken"
      className="max-w-[560px]!"
    >
      <div className="pacc-ext">
        {info.pkg && info.lastDay ? (
          <p>
            {running
              ? `Your ${info.pkg.name} pass ends on ${formatDay(info.lastDay)}. Another session gives access until its own date; it never extends this pass.`
              : `Your ${info.pkg.name} pass ended on ${formatDay(info.lastDay)} and you’re on Free. A new session gives access until that session’s own date.`}
          </p>
        ) : null}
        {chosen ? (
          <SessionPicker
            variant="rows"
            packages={onSale}
            value={chosen.id}
            onChange={setChosenId}
            label="Exam session"
            today={today}
          />
        ) : (
          <p className="sample-note">No other session is on sale on {formatDay(today)}.</p>
        )}
        {current ? (
          <p className="sample-note">
            Your own {current.name} is still on sale. Buying the same session again is not decided, so it isn&rsquo;t listed.
          </p>
        ) : null}
        <ClosedSessions packages={closed} title="Not on sale" currentId={access.packageId} today={today} />
        {chosen ? (
          <>
            <AccessSummary pkg={chosen} current={access} today={today} />
            <ProCartAction pkg={chosen} blockedReason={running ? RUNNING_PASS_REASON : null} idBase="session" />
          </>
        ) : null}
        <div className="psum__actions">
          <button type="button" className="btn btn--outline btn--md" onClick={() => onOpenChange(false)}>
            {closeLabel}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
