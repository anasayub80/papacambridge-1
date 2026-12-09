"use client";

import { ErrorSummary, focusSoon, PasswordField, TextField, type FormErrorItem } from "@/components/forms/fields";
import { demoEmailError } from "@/data/commerce";
import { demoAccountStore, isSignedIn, SAMPLE_STUDENT, useDemoAccount } from "@/lib/demo-state";
import { nextLabel } from "@/lib/next-path";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import { AlertCircle, CircleCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AUTH_PENDING_MS, AuthLayout, DemoNote, nameFromEmail, NextNotice, useNextPath } from "./auth-ui";

/** The address that shows the "doesn't match" error in the demo. */
export const DEMO_WRONG_EMAIL = "wrong@example.com";

function validate(email: string, password: string): FormErrorItem[] {
  const errors: FormErrorItem[] = [];
  const emailError = demoEmailError(email);
  if (emailError) errors.push({ id: "si-email", message: emailError });
  if (!password) errors.push({ id: "si-password", message: "Enter your password." });
  return errors;
}

/**
 * Demo sign-in (Phase 1A.7C). Accepts any example address and any password, shows a pending state,
 * a field-level and a credential error (`wrong@example.com`), and returns to `?next=` when given,
 * otherwise opens the learner portal (Phase 1B.1).
 * No account, session, cookie or password storage exists: success writes a demo name and address
 * to this tab, and the password is discarded.
 */
export function SignInForm() {
  const next = useNextPath();
  const router = useRouter();
  const account = useDemoAccount();
  const hydrated = useHydrated();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [phase, setPhase] = useState<"idle" | "pending" | "rejected">("idle");
  const summaryRef = useRef<HTMLDivElement>(null);
  const rejectRef = useRef<HTMLParagraphElement>(null);
  const timer = useRef<number | null>(null);
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  if (hydrated && isSignedIn(account) && phase !== "pending") {
    return (
      <AuthLayout title="You’re signed in" lede="This tab is using a demo account." titleId="si-done">
        <div className="auth__panel auth__ok">
          <CircleCheck width={40} height={40} strokeWidth={1.6} aria-hidden="true" />
          <p>
            Signed in to the demo as <b>{account?.name}</b> ({account?.email}).
          </p>
          <div className="ph__ctas">
            <Link className="btn btn--primary" href={next ?? routes.learn()}>
              {next ? `Continue to ${nextLabel(next)}` : "Go to my learner area"}
            </Link>
            <button type="button" className="btn btn--outline" onClick={() => demoAccountStore.write(null)}>
              Sign out of demo
            </button>
          </div>
        </div>
        <DemoNote>Signing out only clears the demo name and address from this tab.</DemoNote>
      </AuthLayout>
    );
  }

  const errors = submitted ? validate(email, password) : [];
  const errorFor = (id: string) => errors.find((error) => error.id === id)?.message ?? null;
  const pending = phase === "pending";

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setSubmitted(true);
    if (validate(email, password).length > 0) {
      setPhase("idle");
      focusSoon(() => summaryRef.current);
      return;
    }
    setPhase("pending");
    const address = email.trim().toLowerCase();
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setPassword("");
      if (address === DEMO_WRONG_EMAIL) {
        setPhase("rejected");
        focusSoon(() => rejectRef.current);
        return;
      }
      demoAccountStore.write({
        name: address === SAMPLE_STUDENT.email ? SAMPLE_STUDENT.name : nameFromEmail(address),
        email: address,
        verified: true,
      });
      setPhase("idle");
      // Back to where sign-in started (a paper, course or checkout), else the learner area, which
      // sends a new student to the welcome steps and a returning one straight to Home.
      router.push(next ?? routes.learn());
    }, AUTH_PENDING_MS);
  }

  return (
    <AuthLayout title="Sign in" lede="Pick up where you left off. You never need an account to browse or read free resources.">
      <NextNotice next={next} />
      <div className="auth__panel">
        <form className="auth__form" noValidate onSubmit={submit}>
          <ErrorSummary ref={summaryRef} errors={errors} />
          {phase === "rejected" ? (
            <p className="auth__alert" role="alert" tabIndex={-1} ref={rejectRef}>
              <AlertCircle width={18} height={18} strokeWidth={2} aria-hidden="true" />
              <span>That email and password don&rsquo;t match a demo account. Check them and try again.</span>
            </p>
          ) : null}
          <TextField
            id="si-email"
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={errorFor("si-email")}
            disabled={pending}
            maxLength={120}
          />
          <PasswordField
            id="si-password"
            label="Password"
            autoComplete="off"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={errorFor("si-password")}
            disabled={pending}
            maxLength={128}
          />
          <div className="auth__row">
            <Link className="auth__link" href={routes.forgotPassword(next)}>
              Forgot password?
            </Link>
          </div>
          <button type="submit" className="btn btn--primary btn--block auth__submit" aria-disabled={pending || undefined}>
            {pending ? "Signing in…" : "Sign in"}
          </button>
          <p className="auth__status sr-only" role="status">
            {pending ? "Signing in to the demo. Nothing is sent." : ""}
          </p>
        </form>
        <p className="auth__alt">
          New to PapaCambridge? <Link href={routes.signUp(next)}>Create an account</Link>
        </p>
      </div>
      <DemoNote>
        <b>Demo only.</b> Any example address (such as student@example.com) and any password signs in; try{" "}
        {DEMO_WRONG_EMAIL} to see an error. Nothing is checked, sent or stored, and passwords are never saved. Other
        sign-in methods are not decided.
      </DemoNote>
    </AuthLayout>
  );
}
