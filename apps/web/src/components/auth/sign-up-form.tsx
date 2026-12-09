"use client";

import { ErrorSummary, focusSoon, PasswordField, TextField, type FormErrorItem } from "@/components/forms/fields";
import { demoEmailError, DEMO_PASSWORD_MIN } from "@/data/commerce";
import { demoAccountStore } from "@/lib/demo-state";
import { routes } from "@/lib/routes";
import { Check, Circle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AUTH_PENDING_MS, AuthLayout, DemoNote, nameFromEmail, NextNotice, useNextPath } from "./auth-ui";

export function passwordRules(password: string) {
  return [
    { id: "length", label: `At least ${DEMO_PASSWORD_MIN} characters`, met: password.length >= DEMO_PASSWORD_MIN },
    { id: "mixed", label: "A letter and a number", met: /[a-z]/i.test(password) && /\d/.test(password) },
  ];
}

function validate(email: string, password: string): FormErrorItem[] {
  const errors: FormErrorItem[] = [];
  const emailError = demoEmailError(email);
  if (emailError) errors.push({ id: "su-email", message: emailError });
  if (!password) errors.push({ id: "su-password", message: "Create a password." });
  else if (passwordRules(password).some((rule) => !rule.met))
    errors.push({ id: "su-password", message: `Use at least ${DEMO_PASSWORD_MIN} characters, with a letter and a number.` });
  return errors;
}

/**
 * Demo sign-up (Phase 1A.7C): an optional name, an example email and a password, nothing else (no
 * birth date, school or phone: age, consent and privacy rules are not decided). Success keeps an
 * unverified demo account in this tab and goes to the email verification screen. No account is
 * created and the password is discarded.
 */
export function SignUpForm() {
  const next = useNextPath();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number | null>(null);
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  const errors = submitted ? validate(email, password) : [];
  const errorFor = (id: string) => errors.find((error) => error.id === id)?.message ?? null;
  const rules = passwordRules(password);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setSubmitted(true);
    if (validate(email, password).length > 0) {
      focusSoon(() => summaryRef.current);
      return;
    }
    setPending(true);
    const address = email.trim().toLowerCase();
    const display = name.trim().slice(0, 60) || nameFromEmail(address);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setPassword("");
      demoAccountStore.write({ name: display, email: address, verified: false });
      router.push(routes.verifyEmail({ next }));
    }, AUTH_PENDING_MS);
  }

  return (
    <AuthLayout title="Create your account" lede="For your purchases, Pro access and saved work. Browsing stays open to everyone.">
      <NextNotice next={next} />
      <div className="auth__panel">
        <form className="auth__form" noValidate onSubmit={submit}>
          <ErrorSummary ref={summaryRef} errors={errors} />
          <TextField
            id="su-name"
            label="What should we call you?"
            optional
            autoComplete="off"
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={pending}
            maxLength={60}
          />
          <TextField
            id="su-email"
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            hint="Example addresses only in this demo, such as student@example.com."
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={errorFor("su-email")}
            disabled={pending}
            maxLength={120}
          />
          <PasswordField
            id="su-password"
            label="Password"
            autoComplete="off"
            hint={
              <ul className="auth__rules" aria-label="Password rules (sample)">
                {rules.map((rule) => (
                  <li key={rule.id} data-met={rule.met ? "" : undefined}>
                    {rule.met ? (
                      <Check width={14} height={14} strokeWidth={2.6} aria-hidden="true" />
                    ) : (
                      <Circle width={14} height={14} strokeWidth={2} aria-hidden="true" />
                    )}
                    <span>
                      {rule.label}
                      <span className="sr-only">{rule.met ? " (met)" : " (not met yet)"}</span>
                    </span>
                  </li>
                ))}
              </ul>
            }
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={errorFor("su-password")}
            disabled={pending}
            maxLength={128}
          />
          <button type="submit" className="btn btn--primary btn--block auth__submit" aria-disabled={pending || undefined}>
            {pending ? "Creating your demo account…" : "Create account"}
          </button>
          <p className="sr-only" role="status">
            {pending ? "Creating a demo account in this tab. Nothing is sent." : ""}
          </p>
          <p className="sample-note">
            At launch, creating an account will mean accepting the <Link href={routes.legal("terms")}>Terms of use</Link> and
            the <Link href={routes.legal("privacy")}>Privacy policy</Link>; both are drafts awaiting legal review.
          </p>
        </form>
        <p className="auth__alt">
          Already have an account? <Link href={routes.signIn(next)}>Sign in</Link>
        </p>
      </div>
      <DemoNote>
        <b>Demo only.</b> No account is created and nothing is sent or stored on a server; the password is discarded.
        Minimum age, parental consent and privacy rules for students are not decided, so no birth date, school or phone
        number is asked for. Other sign-up methods are not decided.
      </DemoNote>
    </AuthLayout>
  );
}
