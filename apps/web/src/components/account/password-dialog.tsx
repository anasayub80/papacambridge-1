"use client";

import { useDemoRequest } from "@/components/auth/auth-kit";
import { PasswordField } from "@/components/forms/fields";
import { DEMO_WRONG_PASSWORD, newPasswordProblem, passwordRules } from "@/lib/demo-auth";
import { ModalDialog } from "@papacambridge/ui";
import { CircleCheck } from "lucide-react";
import { useId, useRef, useState, type FormEvent } from "react";
import { AccountMessage, Pending } from "./rows";

type Step = "current" | "new" | "done";

/**
 * Changing the password, as a labelled prototype (adapted from the reference account app's
 * password dialog, with the sign-up screens' rules): the current password, then a new one with
 * its rules and confirmation, then completion. Values live only in this dialog's memory while it
 * is open and are cleared when it closes: never written to storage, the account, logs or anything
 * else, and never compared with anything but the demo's fixed wrong password.
 */
export function PasswordDialog({ open, onOpenChange, onChanged }: { open: boolean; onOpenChange: (open: boolean) => void; onChanged: () => void }) {
  const id = useId();
  const [step, setStep] = useState<Step>("current");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<{ current?: string; next?: string; confirm?: string }>({});
  const { pending, run } = useDemoRequest<"check" | "save">();
  const currentRef = useRef<HTMLInputElement>(null);
  const nextRef = useRef<HTMLInputElement>(null);

  const clear = () => {
    setStep("current");
    setCurrent("");
    setNext("");
    setConfirm("");
    setError({});
  };
  // Each opening starts empty; closing forgets every value typed (adjusted while rendering).
  const [shown, setShown] = useState(open);
  if (open !== shown) {
    setShown(open);
    clear();
  }

  const close = () => onOpenChange(false);

  const checkCurrent = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    if (!current) {
      setError({ current: "Enter your current password." });
      currentRef.current?.focus();
      return;
    }
    run("check", () => {
      if (current === DEMO_WRONG_PASSWORD) {
        setError({ current: "That password isn’t right. Try again." });
        setCurrent("");
        currentRef.current?.focus();
        return;
      }
      setError({});
      setStep("new");
    });
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    const found: { next?: string; confirm?: string } = {};
    found.next = newPasswordProblem(next) ?? (next === current ? "Choose a password different from your current one." : undefined);
    if (!found.next) found.confirm = !confirm ? "Enter the new password again." : confirm !== next ? "The passwords don’t match." : undefined;
    setError(found);
    if (found.next) {
      nextRef.current?.focus();
      return;
    }
    if (found.confirm) return;
    run("save", () => {
      setCurrent("");
      setNext("");
      setConfirm("");
      setStep("done");
      onChanged();
    });
  };

  const rules = passwordRules(next);

  return (
    <ModalDialog open={open} onOpenChange={onOpenChange} title="Change password" description="Prototype · nothing is stored or sent" className="max-w-[500px]!">
      {step === "current" ? (
        <form className="acc-dlg" onSubmit={checkCurrent} noValidate aria-busy={pending === "check" || undefined}>
          <p className="acc-dlg__step">Step 1 of 2</p>
          <p className="acc-dlg__text">First, confirm it&rsquo;s you with your current password.</p>
          <PasswordField
            ref={currentRef}
            id={`${id}-current`}
            label="Current password"
            autoComplete="current-password"
            value={current}
            onChange={(event) => {
              setCurrent(event.target.value);
              if (error.current) setError({});
            }}
            error={error.current}
            maxLength={128}
            autoFocus
          />
          <p className="acc-dlg__fine">Demo: any password works except “{DEMO_WRONG_PASSWORD}”, which shows the wrong-password message.</p>
          <div className="acc-dlg__actions">
            <button type="button" className="btn btn--neutral btn--md" onClick={close}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary btn--md" aria-disabled={pending === "check" || undefined}>
              {pending === "check" ? <Pending label="Checking…" /> : "Continue"}
            </button>
          </div>
        </form>
      ) : step === "new" ? (
        <form className="acc-dlg" onSubmit={save} noValidate aria-busy={pending === "save" || undefined}>
          <p className="acc-dlg__step">Step 2 of 2</p>
          <PasswordField
            ref={nextRef}
            id={`${id}-new`}
            label="New password"
            autoComplete="new-password"
            value={next}
            onChange={(event) => {
              setNext(event.target.value);
              if (error.next) setError({});
            }}
            error={error.next}
            describedByExtra={`${id}-rules`}
            maxLength={128}
            autoFocus
          />
          <ul id={`${id}-rules`} className="acc-rules" aria-label="Password rules">
            {rules.map((rule) => (
              <li key={rule.id} data-ok={rule.ok ? "" : undefined}>
                {rule.ok ? <CircleCheck width={16} height={16} strokeWidth={2} aria-hidden="true" /> : <span className="acc-rules__dot" aria-hidden="true" />}
                {rule.label}
                <span className="sr-only">{rule.ok ? " (done)" : " (not yet)"}</span>
              </li>
            ))}
            <li>Sample rules: PapaCambridge&rsquo;s real password rules are not decided.</li>
          </ul>
          <PasswordField
            id={`${id}-confirm`}
            label="Confirm new password"
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => {
              setConfirm(event.target.value);
              if (error.confirm) setError({});
            }}
            error={error.confirm}
            maxLength={128}
          />
          <div className="acc-dlg__actions">
            <button type="button" className="btn btn--neutral btn--md acc-dlg__left" onClick={() => setStep("current")}>
              Back
            </button>
            <button type="button" className="btn btn--neutral btn--md" onClick={close}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary btn--md" aria-disabled={pending === "save" || undefined}>
              {pending === "save" ? <Pending label="Saving…" /> : "Change password"}
            </button>
          </div>
        </form>
      ) : (
        <div className="acc-dlg">
          <AccountMessage tone="ok">
            <b>Password changed (demo).</b>
          </AccountMessage>
          <p className="acc-dlg__text">
            Nothing was stored or sent, and signing in works as before. Whether changing a password signs out your other devices is
            not decided.
          </p>
          <div className="acc-dlg__actions">
            <button type="button" className="btn btn--primary btn--md" autoFocus onClick={close}>
              Done
            </button>
          </div>
        </div>
      )}
    </ModalDialog>
  );
}
