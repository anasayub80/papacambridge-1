"use client";

import { ErrorSummary, focusSoon, PasswordField, TextField, type FormErrorItem } from "@/components/forms/fields";
import { demoEmailError } from "@/data/commerce";
import { demoAccountStore, useDemoAccount } from "@/lib/demo-state";
import { nextLabel } from "@/lib/next-path";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import { CircleCheck, Clock, MailCheck } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AUTH_PENDING_MS, AuthLayout, DemoNote, NextNotice, useNextPath } from "./auth-ui";
import { passwordRules } from "./sign-up-form";

/** The only reset token the demo accepts; anything else shows the expired-link state. */
export const DEMO_RESET_TOKEN = "demo";

function useTimer() {
  const timer = useRef<number | null>(null);
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);
  return (run: () => void) => {
    timer.current = window.setTimeout(() => {
      timer.current = null;
      run();
    }, AUTH_PENDING_MS);
  };
}

/**
 * Forgot password (Phase 1A.7C). The answer never says whether an account exists (no account
 * enumeration), and no email is sent: the demo offers the reset link on screen instead.
 */
export function ForgotPasswordForm() {
  const next = useNextPath();
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [phase, setPhase] = useState<"idle" | "pending" | "sent">("idle");
  const summaryRef = useRef<HTMLDivElement>(null);
  const later = useTimer();
  const emailError = submitted ? demoEmailError(email) : null;
  const errors: FormErrorItem[] = emailError ? [{ id: "fp-email", message: emailError }] : [];

  function submit(event: FormEvent) {
    event.preventDefault();
    if (phase === "pending") return;
    setSubmitted(true);
    if (demoEmailError(email)) {
      focusSoon(() => summaryRef.current);
      return;
    }
    setPhase("pending");
    later(() => {
      setPhase("sent");
      focusSoon(() => document.getElementById("fp-sent"));
    });
  }

  if (phase === "sent") {
    return (
      <AuthLayout title="Check your inbox" titleId="fp-sent" lede="If an account uses that address, a reset link is on its way.">
        <div className="auth__panel auth__ok">
          <MailCheck width={40} height={40} strokeWidth={1.6} aria-hidden="true" />
          <p>
            We&rsquo;d send a link to <b>{email.trim()}</b> that expires after a while (the exact time is not decided).{" "}
            <b>This demo sends no email</b>, so open the demo link below.
          </p>
          <div className="ph__ctas">
            <Link className="btn btn--primary" href={routes.resetPassword(DEMO_RESET_TOKEN)}>
              Open the demo reset link
            </Link>
            <Link className="btn btn--outline" href={routes.signIn(next)}>
              Back to sign in
            </Link>
          </div>
        </div>
        <DemoNote>The same message shows whether or not an account exists, so the form can&rsquo;t reveal who has one.</DemoNote>
      </AuthLayout>
    );
  }

  const pending = phase === "pending";
  return (
    <AuthLayout title="Reset your password" lede="Enter your account’s email and we’ll send you a link to choose a new password.">
      <NextNotice next={next} />
      <div className="auth__panel">
        <form className="auth__form" noValidate onSubmit={submit}>
          <ErrorSummary ref={summaryRef} errors={errors} />
          <TextField
            id="fp-email"
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={emailError}
            disabled={pending}
            maxLength={120}
          />
          <button type="submit" className="btn btn--primary btn--block auth__submit" aria-disabled={pending || undefined}>
            {pending ? "Sending…" : "Send reset link"}
          </button>
          <p className="sr-only" role="status">
            {pending ? "Preparing the demo reset link. Nothing is sent." : ""}
          </p>
        </form>
        <p className="auth__alt">
          Remembered it? <Link href={routes.signIn(next)}>Sign in</Link>
        </p>
      </div>
      <DemoNote>
        <b>Demo only.</b> Example addresses only; no email is sent and nothing is stored.
      </DemoNote>
    </AuthLayout>
  );
}

/**
 * Reset password (Phase 1A.7C): `?token=demo` shows the form; any other or missing token shows the
 * expired or invalid link state. Success changes nothing anywhere (there is no password store).
 */
export function ResetPasswordForm() {
  const token = useSearchParams().get("token");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [phase, setPhase] = useState<"idle" | "pending" | "done">("idle");
  const summaryRef = useRef<HTMLDivElement>(null);
  const later = useTimer();

  if (token !== DEMO_RESET_TOKEN) {
    return (
      <AuthLayout title="This link has expired" lede="Reset links work once and only for a limited time.">
        <div className="auth__panel auth__ok">
          <Clock width={40} height={40} strokeWidth={1.6} aria-hidden="true" />
          <p>Ask for a new link and use the most recent email we send.</p>
          <div className="ph__ctas">
            <Link className="btn btn--primary" href={routes.forgotPassword()}>
              Request a new link
            </Link>
            <Link className="btn btn--outline" href={routes.signIn()}>
              Back to sign in
            </Link>
          </div>
        </div>
        <DemoNote>Demo state: any reset link except the demo one shows this page.</DemoNote>
      </AuthLayout>
    );
  }

  if (phase === "done") {
    return (
      <AuthLayout title="Password changed" titleId="rp-done" lede="You can sign in with your new password.">
        <div className="auth__panel auth__ok">
          <CircleCheck width={40} height={40} strokeWidth={1.6} aria-hidden="true" />
          <p>In this demo nothing was changed or stored: there are no real accounts or passwords.</p>
          <div className="ph__ctas">
            <Link className="btn btn--primary" href={routes.signIn()}>
              Sign in
            </Link>
          </div>
        </div>
      </AuthLayout>
    );
  }

  const errors: FormErrorItem[] = [];
  if (submitted) {
    if (!password) errors.push({ id: "rp-password", message: "Enter a new password." });
    else if (passwordRules(password).some((rule) => !rule.met))
      errors.push({ id: "rp-password", message: "Use at least 8 characters, with a letter and a number." });
    if (password && confirm !== password) errors.push({ id: "rp-confirm", message: "The passwords don’t match." });
  }
  const errorFor = (id: string) => errors.find((error) => error.id === id)?.message ?? null;
  const pending = phase === "pending";

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setSubmitted(true);
    const invalid = !password || passwordRules(password).some((rule) => !rule.met) || confirm !== password;
    if (invalid) {
      focusSoon(() => summaryRef.current);
      return;
    }
    setPhase("pending");
    later(() => {
      setPassword("");
      setConfirm("");
      setPhase("done");
      focusSoon(() => document.getElementById("rp-done"));
    });
  }

  return (
    <AuthLayout title="Choose a new password" lede="Use a password you don’t use anywhere else.">
      <div className="auth__panel">
        <form className="auth__form" noValidate onSubmit={submit}>
          <ErrorSummary ref={summaryRef} errors={errors} />
          <PasswordField
            id="rp-password"
            label="New password"
            autoComplete="off"
            hint="At least 8 characters, with a letter and a number (sample rule)."
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={errorFor("rp-password")}
            disabled={pending}
            maxLength={128}
          />
          <PasswordField
            id="rp-confirm"
            label="Confirm new password"
            autoComplete="off"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            error={errorFor("rp-confirm")}
            disabled={pending}
            maxLength={128}
          />
          <button type="submit" className="btn btn--primary btn--block auth__submit" aria-disabled={pending || undefined}>
            {pending ? "Saving…" : "Save new password"}
          </button>
          <p className="sr-only" role="status">
            {pending ? "Saving in the demo. Nothing is sent or stored." : ""}
          </p>
        </form>
      </div>
      <DemoNote>
        <b>Demo only.</b> Passwords are never stored or sent anywhere.
      </DemoNote>
    </AuthLayout>
  );
}

/**
 * Email verification information and confirmation (Phase 1A.7C). After demo sign-up the account
 * is unverified: the screen explains the email (none is sent) and offers the demo link, which
 * marks the demo account verified and returns to `?next=`. `?status=expired` shows the expired
 * link state. No email exists anywhere in this flow.
 */
export function VerifyEmailPanel() {
  const next = useNextPath();
  const status = useSearchParams().get("status");
  const account = useDemoAccount();
  const hydrated = useHydrated();
  const [resent, setResent] = useState(false);

  if (!hydrated) return <div className="auth" aria-hidden="true" />;

  if (status === "expired") {
    return (
      <AuthLayout title="This verification link has expired" lede="Links work once and only for a limited time.">
        <div className="auth__panel auth__ok">
          <Clock width={40} height={40} strokeWidth={1.6} aria-hidden="true" />
          <p>{account ? `Send a new link to ${account.email}.` : "Sign in to send a new link."}</p>
          <div className="ph__ctas">
            {account ? (
              <Link className="btn btn--primary" href={routes.verifyEmail({ next })}>
                Send a new link
              </Link>
            ) : (
              <Link className="btn btn--primary" href={routes.signIn(next)}>
                Sign in
              </Link>
            )}
          </div>
        </div>
        <DemoNote>Demo state, opened with ?status=expired.</DemoNote>
      </AuthLayout>
    );
  }

  if (!account) {
    return (
      <AuthLayout title="Nothing to verify" lede="Verification links are for new accounts.">
        <div className="auth__panel auth__ok">
          <MailCheck width={40} height={40} strokeWidth={1.6} aria-hidden="true" />
          <p>There is no demo account in this tab waiting for verification.</p>
          <div className="ph__ctas">
            <Link className="btn btn--primary" href={routes.signUp(next)}>
              Create an account
            </Link>
            <Link className="btn btn--outline" href={routes.signIn(next)}>
              Sign in
            </Link>
          </div>
        </div>
      </AuthLayout>
    );
  }

  if (account.verified) {
    return (
      <AuthLayout title="Email verified" titleId="ve-done" lede="Your demo account is ready.">
        <div className="auth__panel auth__ok">
          <CircleCheck width={40} height={40} strokeWidth={1.6} aria-hidden="true" />
          <p>
            <b>{account.email}</b> is verified for this demo, and you&rsquo;re signed in as {account.name}.
          </p>
          <div className="ph__ctas">
            <Link className="btn btn--primary" href={next ?? routes.learnWelcome()}>
              {next ? `Continue to ${nextLabel(next)}` : "Set up my learner area"}
            </Link>
          </div>
        </div>
        <DemoNote>Nothing was sent or stored on a server: the demo account lives in this tab only.</DemoNote>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Verify your email" lede="One more step before your account is ready.">
      <NextNotice next={next} />
      <div className="auth__panel auth__ok">
        <MailCheck width={40} height={40} strokeWidth={1.6} aria-hidden="true" />
        <p>
          We&rsquo;d send a verification link to <b>{account.email}</b>. <b>This demo sends no email</b>, so use the demo link
          instead.
        </p>
        <div className="ph__ctas">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              demoAccountStore.write({ ...account, verified: true });
              focusSoon(() => document.getElementById("ve-done"));
            }}
          >
            Open the demo verification link
          </button>
          <button type="button" className="btn btn--outline" onClick={() => setResent(true)}>
            Resend the email
          </button>
        </div>
        <p className="auth__status" role="status">
          {resent ? "Demo: no email was sent. In the real service a new link would replace the old one." : ""}
        </p>
        <p>
          Wrong address? <Link href={routes.signUp(next)}>Start again</Link>
        </p>
      </div>
      <DemoNote>
        <b>Demo only.</b> Nothing is sent. Verification links would expire after a while (not decided); see the{" "}
        <Link href={routes.verifyEmail({ status: "expired" })}>expired link state</Link>.
      </DemoNote>
    </AuthLayout>
  );
}
