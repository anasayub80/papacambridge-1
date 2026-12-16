"use client";

import { TextField } from "@/components/forms/fields";
import type { SampleFamily } from "@/data/parent/model";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { checkSignInCode, CODE_LIMITS, signInCodeProblem } from "./accounts";
import { loadSampleFamily } from "./family";
import { useParentUi } from "./parent-context";

// Reviewer-only (the sample codes): development builds with fixtures only.
const SampleSignInCodes =
  process.env.NODE_ENV !== "production" && process.env.PC_FIXTURES === "1"
    ? dynamic(() => import("./student-sim").then((module) => module.SampleSignInCodes))
    : null;

type Problem = { readonly kind: "wrong" | "expired" | "tries" | "no-more" } | null;

const PROBLEM_TEXT: Record<NonNullable<Problem>["kind"], { title: string; body: string }> = {
  wrong: { title: "That code isn’t right.", body: "Check the latest email from PapaCambridge, or send a new code." },
  expired: { title: "That code has expired.", body: `Codes work for ${CODE_LIMITS.minutes} minutes. Send a new one.` },
  tries: { title: "Too many tries.", body: "For your security, send a new code to continue." },
  "no-more": { title: "No more codes for now.", body: "Wait 15 minutes, then try again. In this prototype, reload the page to start over." },
};

/** Seconds left before another code can be sent (a rate limit, not a delay: the code is "sent" at once). */
function useWait(start: number) {
  const [left, setLeft] = useState(start);
  useEffect(() => {
    if (left <= 0) return;
    const timer = window.setTimeout(() => setLeft((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [left]);
  return { left, restart: () => setLeft(CODE_LIMITS.resendSeconds) };
}

/**
 * The one-time code step shared by guardian sign-in and invitations (1D.3B): a 6-digit code sent to
 * the address, with wrong, expired and too-many-tries answers and Send a new code after a wait.
 * Prototype limits (G14) are labelled. Nothing is sent or checked by a server: sample codes only.
 */
export function CodeStep({ address, onVerified, onBack, backLabel }: { address: string; onVerified: () => void; onBack?: () => void; backLabel?: string }) {
  const { announce } = useParentUi();
  const [family, setFamily] = useState<SampleFamily | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [problem, setProblem] = useState<Problem>(null);
  const [tries, setTries] = useState(0);
  const [resends, setResends] = useState(0);
  const wait = useWait(CODE_LIMITS.resendSeconds);
  const field = useRef<HTMLInputElement>(null);
  const notice = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    loadSampleFamily().then((value) => live && setFamily(value));
    return () => {
      live = false;
    };
  }, []);

  const blocked = problem?.kind === "tries" || problem?.kind === "no-more";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (blocked) return;
    const format = signInCodeProblem(code);
    setError(format);
    if (format) {
      setProblem(null);
      field.current?.focus();
      return;
    }
    const result = family ? checkSignInCode(code, family) : "wrong";
    if (result === "ok") {
      onVerified();
      return;
    }
    const used = tries + 1;
    setTries(used);
    setProblem({ kind: used >= CODE_LIMITS.tries ? "tries" : result });
    requestAnimationFrame(() => notice.current?.focus());
  };

  const resend = () => {
    if (resends >= CODE_LIMITS.resends) {
      setProblem({ kind: "no-more" });
      requestAnimationFrame(() => notice.current?.focus());
      return;
    }
    setResends((value) => value + 1);
    setTries(0);
    setProblem(null);
    setError(null);
    setCode("");
    wait.restart();
    announce(`A new code was sent to ${address}.`);
    field.current?.focus();
  };

  return (
    <form className="gd-form" noValidate onSubmit={submit}>
      <TextField
        ref={field}
        id="gd-code"
        label="6-digit code"
        hint={`Sent to ${address}. It works for ${CODE_LIMITS.minutes} minutes.`}
        className="gd-code"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        pattern="[0-9]*"
        maxLength={CODE_LIMITS.length}
        value={code}
        error={error}
        disabled={blocked}
        onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, CODE_LIMITS.length))}
      />
      {problem ? (
        <div className="gd-alert gd-alert--danger" role="alert" tabIndex={-1} ref={notice}>
          <p>
            <b>{PROBLEM_TEXT[problem.kind].title}</b> {PROBLEM_TEXT[problem.kind].body}
          </p>
        </div>
      ) : null}
      <div className="gd-form__acts">
        <button type="submit" className="btn btn--primary" disabled={blocked}>
          Continue
        </button>
        <button type="button" className="btn btn--outline" onClick={resend} disabled={wait.left > 0 && problem?.kind !== "no-more"} aria-describedby="gd-code-wait">
          Send a new code
        </button>
        {onBack ? (
          <button type="button" className="btn btn--neutral" onClick={onBack}>
            {backLabel ?? "Back"}
          </button>
        ) : null}
      </div>
      <p id="gd-code-wait" className="gd-note" aria-live="off">
        {wait.left > 0 ? `You can ask for a new code in ${wait.left} seconds. ` : ""}
        Prototype defaults, not decided yet: a code works for {CODE_LIMITS.minutes} minutes, with {CODE_LIMITS.tries} tries and up to {CODE_LIMITS.resends} new codes. No email is sent in this prototype.
      </p>
      {process.env.NODE_ENV !== "production" && process.env.PC_FIXTURES === "1" && SampleSignInCodes ? <SampleSignInCodes /> : null}
    </form>
  );
}
