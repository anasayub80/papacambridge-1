"use client";

import { TextField } from "@/components/forms/fields";
import { useLearner } from "@/components/learner/learner-context";
import { cleanDisplayName, displayNameProblem, NAME_MAX, saveDisplayName } from "@/lib/account/identity";
import { ModalDialog } from "@papacambridge/ui";
import { useId, useState, type FormEvent } from "react";

/** Changing the display name (adapted from the reference account app's name dialog; this tab only). */
export function NameDialog({ open, onOpenChange, onSaved }: { open: boolean; onOpenChange: (open: boolean) => void; onSaved: (name: string) => void }) {
  const { account } = useLearner();
  const id = useId();
  const [value, setValue] = useState(account.name);
  const [error, setError] = useState<string | null>(null);
  // Each opening starts from the current name (state adjusted while rendering, not in an effect).
  const [shown, setShown] = useState(open);
  if (open !== shown) {
    setShown(open);
    if (open) {
      setValue(account.name);
      setError(null);
    }
  }
  const change = (next: boolean) => onOpenChange(next);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const problem = displayNameProblem(value) ?? (cleanDisplayName(value) === account.name ? "That’s already your display name." : null);
    setError(problem);
    if (problem) return;
    const name = cleanDisplayName(value);
    saveDisplayName(account, name);
    onSaved(name);
  };

  return (
    <ModalDialog open={open} onOpenChange={change} title="Display name" description="Shown in the learner area and the account menu" className="max-w-[480px]!">
      <form className="acc-dlg" onSubmit={submit} noValidate>
        <TextField
          id={`${id}-name`}
          label="Display name"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            if (error) setError(displayNameProblem(event.target.value));
          }}
          error={error}
          hint={`Up to ${NAME_MAX} characters. Your account ID doesn’t change.`}
          autoComplete="nickname"
          maxLength={NAME_MAX + 20}
          autoFocus
        />
        <p className="acc-dlg__fine">Prototype: kept in this tab only and restored if you sign in again with this address here.</p>
        <div className="acc-dlg__actions">
          <button type="button" className="btn btn--neutral btn--md" onClick={() => change(false)}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary btn--md">
            Save
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
