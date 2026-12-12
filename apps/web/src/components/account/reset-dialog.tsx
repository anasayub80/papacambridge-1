"use client";

import { countLocalData, resetLocalData, type LocalDataCount, type ResetResult } from "@/lib/account/local-data";
import { ModalDialog } from "@papacambridge/ui";
import { useState } from "react";
import { AccountMessage } from "./rows";

/**
 * Confirming the scoped reset: what will go (counted when the dialog opens), what stays, then the
 * reset through each store's own interface (lib/account/local-data.ts). Never clears storage.
 */
export function ResetDialog({
  open,
  onOpenChange,
  owner,
  email,
  onReset,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  owner: string;
  email: string;
  onReset: (result: ResetResult) => void;
}) {
  const [counts, setCounts] = useState<LocalDataCount[]>(() => countLocalData(owner));
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState(open);
  if (open !== shown) {
    setShown(open);
    if (open) {
      setCounts(countLocalData(owner));
      setFailed(false);
    }
  }
  const present = counts.filter((item) => item.count > 0);
  const total = present.reduce((sum, item) => sum + item.count, 0);

  const reset = () => {
    try {
      const result = resetLocalData(owner);
      onReset(result);
      onOpenChange(false);
    } catch {
      setFailed(true);
      setCounts(countLocalData(owner));
    }
  };

  return (
    <ModalDialog open={open} onOpenChange={onOpenChange} title="Reset my local demo data" description="This browser tab only · can’t be undone" className="max-w-[540px]!">
      <div className="acc-dlg">
        {failed ? <AccountMessage tone="danger">Something went wrong, so some records may still be here. Try again.</AccountMessage> : null}
        {total ? (
          <>
            <p className="acc-dlg__text">
              For <b>{email}</b>, this removes from this tab:
            </p>
            <ul className="acc-dlg__list" aria-label="Records to remove">
              {present.map((item) => (
                <li key={item.id}>
                  {item.label}: <b className="pc-tabular">{item.count}</b>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="acc-dlg__text">There&rsquo;s nothing to remove for {email} in this tab.</p>
        )}
        <p className="acc-dlg__fine">
          Stays: your demo account, email and display name, board and subjects, the sample plan state, saved study packs and courses,
          your cart, marks on papers, the theme and your preferences, and other demo accounts&rsquo; records. The prototype&rsquo;s built-in
          sample records aren&rsquo;t affected.
        </p>
        <div className="acc-dlg__actions">
          <button type="button" className="btn btn--neutral btn--md" onClick={() => onOpenChange(false)} autoFocus>
            Cancel
          </button>
          {total ? (
            <button type="button" className="btn btn--neutral btn--md acc-danger acc-danger--strong" onClick={reset}>
              Remove {total === 1 ? "1 record" : `${total} records`}
            </button>
          ) : null}
        </div>
      </div>
    </ModalDialog>
  );
}
