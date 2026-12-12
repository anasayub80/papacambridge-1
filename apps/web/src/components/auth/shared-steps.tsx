"use client";

import { demoAccountStore, SAMPLE_STUDENT, type DemoAccount } from "@/lib/demo-state";
import { codeProblem, DEMO_CODE, DEMO_NEW_STUDENT_EMAIL, DEMO_RECOVERY_CODE, initials, nameFromEmail } from "@/lib/demo-auth";
import { nextLabel } from "@/lib/next-path";
import { savedDisplayName } from "@/lib/owner";
import { routes } from "@/lib/routes";
import { AlertCircle, ChevronRight, KeyRound, LockKeyhole, Smartphone } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Actions, AuthAlert, AuthButton, AuthField, Avatar, CodeField, DemoNote, RememberDevice, Spinner, useDemoRequest } from "./auth-kit";

/** `/sign-in?method=code|phone` with the return path kept. */
export function signInWith(method: "code" | "phone", next: string | null): string {
  const base = routes.signIn(next);
  return `${base}${base.includes("?") ? "&" : "?"}method=${method}`;
}

/**
 * Ends a demo sign-in: writes the demo name and example address to this tab (nothing else; no
 * password, code or number) and goes on to the validated return path, else the learner area,
 * which sends a new student to the welcome steps and a returning one straight to Home.
 */
export function useFinishSignIn(next: string | null) {
  const router = useRouter();
  return (account: { email: string; name?: string | null }, destination?: string) => {
    const email = account.email.trim().toLowerCase();
    demoAccountStore.write({
      // A display name chosen in Settings (1B.10) comes back with the address it was saved for.
      name:
        savedDisplayName(email) ||
        account.name?.trim().slice(0, 60) ||
        (process.env.PC_FIXTURES === "1" && email === SAMPLE_STUDENT.email ? SAMPLE_STUDENT.name : nameFromEmail(email)),
      email,
      verified: true,
    });
    router.push(next ?? destination ?? routes.learn());
  };
}

/* ---------- Google (prototype) ---------- */

/**
 * The Google prototype: in place of Google's own window, a choice of what the demo should do. No
 * Google account, popup, redirect or client ID is involved, and nothing is sent to Google.
 */
export function GoogleChoice({ onAccount, onFail }: { onAccount: (account: { email: string; name: string }) => void; onFail: () => void }) {
  // The returning sample student is offered only in the fixture environment (PC_FIXTURES=1).
  const choices = [
    ...(process.env.PC_FIXTURES === "1" ? [{ email: SAMPLE_STUDENT.email, name: SAMPLE_STUDENT.name, note: "Returning student" }] : []),
    { email: DEMO_NEW_STUDENT_EMAIL, name: nameFromEmail(DEMO_NEW_STUDENT_EMAIL), note: "New student · the welcome steps come next" },
  ];
  return (
    <div className="au-ways">
      <p className="au-ways__lede">
        {process.env.PC_FIXTURES === "1" ? "Choose a sample account for this demo" : "Continue with a demo account"}
      </p>
      {choices.map((choice) => (
        <button key={choice.email} type="button" className="au-way" onClick={() => onAccount(choice)}>
          <Avatar label={initials(choice.name, choice.email)} size={28} />
          <span className="au-way__text">
            {choice.name}
            <small>
              {choice.email} · {choice.note}
            </small>
          </span>
          <ChevronRight aria-hidden="true" />
        </button>
      ))}
      {process.env.PC_FIXTURES === "1" ? (
        <button type="button" className="au-way" onClick={onFail}>
          <AlertCircle aria-hidden="true" />
          <span className="au-way__text">
            Show a failed Google sign-in
            <small>Returns to the first step with the error</small>
          </span>
          <ChevronRight aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

export const GOOGLE_FAILED = "Google sign-in didn’t work. Try again or use your email.";

/* ---------- 2-Step Verification (prototype) ---------- */

type Method = "totp" | "recovery" | "passkey";

const METHODS: Record<Method, { title: string; icon: ReactNode }> = {
  totp: { title: "Get a code from your authenticator app", icon: <Smartphone aria-hidden="true" /> },
  recovery: { title: "Enter a recovery code", icon: <LockKeyhole aria-hidden="true" /> },
  passkey: { title: "Use your passkey", icon: <KeyRound aria-hidden="true" /> },
};

/**
 * The second step after a password or code, as a prototype: an authenticator code, a recovery code,
 * or a passkey (shown, not available). Nothing is verified anywhere: the demo code and recovery
 * code are on screen. Whether PapaCambridge uses 2-Step Verification is not decided.
 */
export function SecondFactor({ remember, onRemember, onDone }: { remember: boolean; onRemember: (value: boolean) => void; onDone: () => void }) {
  const methods: Method[] = ["totp", "recovery", "passkey"];
  const [method, setMethod] = useState<Method>("totp");
  const [choosing, setChoosing] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { pending, run } = useDemoRequest<"verify" | "passkey">();
  const codeRef = useRef<HTMLInputElement>(null);

  if (choosing) {
    return (
      <div className="au-ways">
        <p className="au-ways__lede">Choose how you want to confirm it&rsquo;s you</p>
        {methods.map((m) => (
          <button
            key={m}
            type="button"
            className="au-way"
            onClick={() => {
              setMethod(m);
              setCode("");
              setError(null);
              setChoosing(false);
            }}
          >
            {METHODS[m].icon}
            {METHODS[m].title}
          </button>
        ))}
      </div>
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    setError(null);
    run("verify", () => {
      const problem = method === "totp" ? codeProblem(code, "app") : code.trim().toLowerCase() === DEMO_RECOVERY_CODE ? null : "That recovery code isn’t right.";
      if (problem) {
        setError(problem);
        setCode("");
        window.setTimeout(() => codeRef.current?.focus());
        return;
      }
      onDone();
      return "keep";
    });
  };

  return (
    <div className="au-form au-form--gap-lg">
      {error ? <AuthAlert>{error}</AuthAlert> : null}
      {method === "passkey" ? (
        <div className="au-form au-form--gap">
          <p className="au-note">Use the passkey on this device, your phone or a security key.</p>
          <AuthButton
            className="au-btn--block"
            aria-disabled={pending === "passkey" || undefined}
            onClick={() => {
              if (pending) return;
              run("passkey", () => setError("Passkeys aren’t available in this prototype. Choose another way to confirm it’s you."));
            }}
          >
            {pending === "passkey" ? <Spinner /> : <KeyRound aria-hidden="true" />} Use passkey
          </AuthButton>
        </div>
      ) : (
        <form onSubmit={submit} className="au-form au-form--gap" noValidate>
          {method === "totp" ? (
            <CodeField ref={codeRef} id="mfa-code" label="6-digit code" value={code} onValue={setCode} autoFocus hint="Open your authenticator app to see the code." />
          ) : (
            <AuthField
              ref={codeRef}
              id="mfa-recovery"
              label="Recovery code"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="xxxxx-xxxxx"
              autoFocus
              hint="Each recovery code works once."
              maxLength={40}
            />
          )}
          <AuthButton
            type="submit"
            className="au-btn--block"
            disabled={method === "totp" ? code.length !== 6 : code.trim().length < 10}
            aria-disabled={pending === "verify" || undefined}
          >
            {pending === "verify" ? <Spinner /> : null}
            Verify
          </AuthButton>
        </form>
      )}
      <AuthButton variant="link" onClick={() => setChoosing(true)} className="au-start">
        Try another way
      </AuthButton>
      <RememberDevice checked={remember} onChange={onRemember} className="au-remember--tight" />
      <DemoNote>
        <b>Demo:</b> enter {DEMO_CODE}, or the recovery code {DEMO_RECOVERY_CODE}. Nothing is verified anywhere, and whether
        PapaCambridge uses 2-Step Verification is not decided.
      </DemoNote>
    </div>
  );
}

/* ---------- Already signed in ---------- */

/** "You're signed in": the demo account in this tab, a way on, and a way out of the demo. */
export function SignedInBody({ account, next, onSignOut }: { account: DemoAccount; next: string | null; onSignOut: () => void }) {
  return (
    <div className="au-form">
      <div className="au-account">
        <Avatar label={initials(account.name, account.email)} size={36} />
        <p className="au-account__text">
          <b>{account.name}</b>
          <span>{account.email}</span>
        </p>
      </div>
      <Actions
        secondary={
          <AuthButton variant="ghost" size="lg" onClick={onSignOut}>
            Sign out of demo
          </AuthButton>
        }
      >
        <Link className="au-btn au-btn--primary au-btn--lg au-submit" href={next ?? routes.learn()}>
          {next ? `Continue to ${nextLabel(next)}` : "Go to my learning"}
        </Link>
      </Actions>
      <DemoNote>Signing out only clears the demo name and address from this tab.</DemoNote>
    </div>
  );
}
