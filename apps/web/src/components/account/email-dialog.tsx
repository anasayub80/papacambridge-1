"use client";

import { useDemoRequest, useResendWait } from "@/components/auth/auth-kit";
import { TextField } from "@/components/forms/fields";
import { useLearner } from "@/components/learner/learner-context";
import { changeDemoEmail, newEmailProblem, takenAddresses } from "@/lib/account/identity";
import { codeProblem, DEMO_CODE, DEMO_EXPIRED_CODE } from "@/lib/demo-auth";
import { ModalDialog } from "@papacambridge/ui";
import { useId, useRef, useState, type FormEvent } from "react";
import type { PendingEmail } from "./personal-details";
import { AccountMessage, Pending } from "./rows";

type Step = "address" | "code" | "done";

/**
 * Changing the demo email (adapted from the reference account app's email dialog, with the
 * verification steps of the sign-up screens): the new example address, its demo code (with resend,
 * wrong and expired codes) and completion. Nothing is sent and no token exists: the code is the
 * demo's fixed code. The change moves this tab's demo account only; its owner id stays.
 */
export function EmailDialog({
  open,
  onOpenChange,
  pending,
  onPending,
  onChanged,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pending: PendingEmail | null;
  onPending: (pending: PendingEmail | null) => void;
  onChanged: (email: string) => void;
}) {
  const { account } = useLearner();
  const id = useId();
  const [step, setStep] = useState<Step>(pending ? "code" : "address");
  const [address, setAddress] = useState(pending?.email ?? "");
  const [addressError, setAddressError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const { pending: busy, run } = useDemoRequest<"send" | "check" | "resend">();
  const resend = useResendWait();
  const codeRef = useRef<HTMLInputElement>(null);

  // Each opening continues a waiting change or starts again (adjusted while rendering).
  const [shown, setShown] = useState(open);
  if (open !== shown) {
    setShown(open);
    if (open) {
      setStep(pending ? "code" : "address");
      setAddress(pending?.email ?? "");
      setAddressError(null);
      setCode("");
      setCodeError(null);
      setResent(false);
      setDone(null);
    }
  }

  const close = () => onOpenChange(false);

  const sendCode = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const problem = newEmailProblem(address, account.email, takenAddresses(account.email));
    setAddressError(problem);
    if (problem) return;
    const next = address.trim().toLowerCase();
    run("send", () => {
      onPending({ email: next });
      setAddress(next);
      setStep("code");
      setCode("");
      setCodeError(null);
      resend.start();
    });
  };

  const verify = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (code === DEMO_EXPIRED_CODE) {
      setCodeError("This code has expired. Send a new code and use that one.");
      return;
    }
    const problem = codeProblem(code, "email");
    if (problem && code.length !== 6) {
      setCodeError(problem);
      codeRef.current?.focus();
      return;
    }
    run("check", () => {
      if (problem) {
        setCodeError(problem);
        codeRef.current?.focus();
        return;
      }
      changeDemoEmail(account, address);
      setDone(address);
      setStep("done");
    });
  };

  const sendAgain = () => {
    if (busy || resend.waiting) return;
    run("resend", () => {
      setResent(true);
      setCode("");
      setCodeError(null);
      resend.start();
      codeRef.current?.focus();
    });
  };

  return (
    <ModalDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && done) onChanged(done);
        onOpenChange(next);
      }}
      title="Change email"
      description="Prototype · no email is sent"
      className="max-w-[500px]!"
    >
      {step === "address" ? (
        <form className="acc-dlg" onSubmit={sendCode} noValidate aria-busy={busy === "send" || undefined}>
          <p className="acc-dlg__step">Step 1 of 2</p>
          <p className="acc-dlg__text">
            Your email is <b>{account.email}</b>. Enter the new address and we&rsquo;d send it a code to confirm it&rsquo;s yours.
          </p>
          <TextField
            id={`${id}-email`}
            label="New email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            value={address}
            onChange={(event) => {
              setAddress(event.target.value);
              if (addressError) setAddressError(newEmailProblem(event.target.value, account.email, takenAddresses(account.email)));
            }}
            error={addressError}
            hint="Example addresses only, such as you@example.com. Please don’t use a real email."
            maxLength={120}
            autoFocus
          />
          <p className="acc-dlg__fine">Your account ID, study records and purchases stay the same whatever your address.</p>
          <div className="acc-dlg__actions">
            <button type="button" className="btn btn--neutral btn--md" onClick={close}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary btn--md" aria-disabled={busy === "send" || undefined}>
              {busy === "send" ? <Pending label="Sending code…" /> : "Send code"}
            </button>
          </div>
        </form>
      ) : step === "code" ? (
        <form className="acc-dlg" onSubmit={verify} noValidate aria-busy={busy === "check" || undefined}>
          <p className="acc-dlg__step">Step 2 of 2 · Verification pending</p>
          {resent ? <AccountMessage tone="info">A new demo code is “on its way” to {address}. Nothing was sent.</AccountMessage> : null}
          <p className="acc-dlg__text">
            Enter the 6-digit code we&rsquo;d send to <b>{address}</b>. Your email stays <b>{account.email}</b> until it&rsquo;s confirmed.
          </p>
          <TextField
            ref={codeRef}
            id={`${id}-code`}
            label="Verification code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            value={code}
            onChange={(event) => {
              setCode(event.target.value.replace(/\D/g, "").slice(0, 6));
              setCodeError(null);
            }}
            error={codeError}
            maxLength={6}
            autoFocus
          />
          <div className="acc-dlg__links">
            <button type="button" className="acc-linkbtn" onClick={sendAgain} disabled={resend.waiting} aria-disabled={busy === "resend" || undefined}>
              {busy === "resend"
                ? "Sending…"
                : resend.waiting
                  ? `Send a new code (${Math.floor(resend.wait / 60)}:${String(resend.wait % 60).padStart(2, "0")})`
                  : "Send a new code"}
            </button>
            <button
              type="button"
              className="acc-linkbtn"
              onClick={() => {
                onPending(null);
                setStep("address");
                setCode("");
                setCodeError(null);
                resend.stop();
              }}
            >
              Use a different email
            </button>
          </div>
          <p className="acc-dlg__fine">
            Demo: no email is sent. Use {DEMO_CODE}; {DEMO_EXPIRED_CODE} shows an expired code and any other code a wrong one.
          </p>
          <div className="acc-dlg__actions">
            <button type="button" className="btn btn--neutral btn--md" onClick={close}>
              Finish later
            </button>
            <button type="submit" className="btn btn--primary btn--md" aria-disabled={busy === "check" || undefined}>
              {busy === "check" ? <Pending label="Checking…" /> : "Confirm"}
            </button>
          </div>
        </form>
      ) : (
        <div className="acc-dlg">
          <AccountMessage tone="ok">
            <b>Email changed (demo).</b> Your demo account now uses {done} in this tab.
          </AccountMessage>
          <p className="acc-dlg__text">
            No real email address changed and no email was sent. Your account ID, study records, saved items, sample purchases and
            plans stayed with your account.
          </p>
          <div className="acc-dlg__actions">
            <button
              type="button"
              className="btn btn--primary btn--md"
              autoFocus
              onClick={() => {
                if (done) onChanged(done);
                close();
              }}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </ModalDialog>
  );
}
