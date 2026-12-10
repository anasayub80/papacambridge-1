"use client";

import { useDemoRequest } from "@/components/auth/auth-kit";
import { TextField } from "@/components/forms/fields";
import { codeProblem, DEMO_CODE } from "@/lib/demo-auth";
import { ModalDialog } from "@papacambridge/ui";
import { useId, useRef, useState, type FormEvent } from "react";
import { Pending } from "./rows";

/**
 * A preview of setting up 2-Step Verification (after the reference account app's authenticator
 * setup, without its QR code or secret): what would happen, then the demo code. Nothing is set up:
 * no secret, QR code or recovery code is made, and sign-in is unchanged. Whether PapaCambridge
 * offers a second step at all is not decided.
 */
export function TwoStepDialog({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (open: boolean) => void; onDone: () => void }) {
  const id = useId();
  const [step, setStep] = useState<"intro" | "code">("intro");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { pending, run } = useDemoRequest<"check">();
  const codeRef = useRef<HTMLInputElement>(null);
  const [shown, setShown] = useState(open);
  if (open !== shown) {
    setShown(open);
    setStep("intro");
    setCode("");
    setError(null);
  }

  const verify = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    const problem = codeProblem(code, "app");
    if (problem && code.length !== 6) {
      setError(problem);
      codeRef.current?.focus();
      return;
    }
    run("check", () => {
      if (problem) {
        setError(problem);
        codeRef.current?.focus();
        return;
      }
      onDone();
      onOpenChange(false);
    });
  };

  return (
    <ModalDialog open={open} onOpenChange={onOpenChange} title="Set up 2-Step Verification" description="Preview · nothing is turned on" className="max-w-[520px]!">
      {step === "intro" ? (
        <div className="acc-dlg">
          <p className="acc-dlg__text">With 2-Step Verification, signing in on a new device would ask for a second step after your password:</p>
          <ol className="acc-dlg__list">
            <li>Add PapaCambridge to an authenticator app (a QR code would appear here).</li>
            <li>Enter the 6-digit code the app shows.</li>
            <li>Keep the recovery codes shown once, for when you can&rsquo;t use the app.</li>
          </ol>
          <p className="acc-dlg__fine">Not decided: whether PapaCambridge offers this, which methods, and how it works for students under 18.</p>
          <div className="acc-dlg__actions">
            <button type="button" className="btn btn--neutral btn--md" onClick={() => onOpenChange(false)}>
              Cancel
            </button>
            <button type="button" className="btn btn--primary btn--md" autoFocus onClick={() => setStep("code")}>
              Continue
            </button>
          </div>
        </div>
      ) : (
        <form className="acc-dlg" onSubmit={verify} noValidate aria-busy={pending === "check" || undefined}>
          <TextField
            ref={codeRef}
            id={`${id}-code`}
            label="Code from the app"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            value={code}
            onChange={(event) => {
              setCode(event.target.value.replace(/\D/g, "").slice(0, 6));
              setError(null);
            }}
            error={error}
            maxLength={6}
            autoFocus
          />
          <p className="acc-dlg__fine">Demo: no app is involved. Use {DEMO_CODE}; any other code shows the wrong-code message.</p>
          <div className="acc-dlg__actions">
            <button type="button" className="btn btn--neutral btn--md acc-dlg__left" onClick={() => setStep("intro")}>
              Back
            </button>
            <button type="button" className="btn btn--neutral btn--md" onClick={() => onOpenChange(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary btn--md" aria-disabled={pending === "check" || undefined}>
              {pending === "check" ? <Pending label="Checking…" /> : "Turn on preview"}
            </button>
          </div>
        </form>
      )}
    </ModalDialog>
  );
}
