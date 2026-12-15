"use client";

import { STUDENT_PLAN } from "@/data/pricing";
import { codeProblem, DEMO_CODE, demoEmailError, nameFromEmail, newPasswordProblem } from "@/lib/demo-auth";
import { demoAccountStore, isSignedIn, useDemoAccount } from "@/lib/demo-state";
import { routes } from "@/lib/routes";
import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { AuthStep } from "./auth-frame";
import {
  Actions,
  AuthAlert,
  AuthButton,
  AuthField,
  CodeField,
  DemoNote,
  Divider,
  EmailChip,
  LinkRow,
  PasswordRules,
  Providers,
  ResendButton,
  ShowPassword,
  SubmitButton,
  useCheck,
  useDemoRequest,
  useNextPath,
  useResendWait,
} from "./auth-kit";
import { GOOGLE_FAILED, GoogleChoice, SignedInBody, signInWith, useFinishSignIn } from "./shared-steps";

type Step = "details" | "password" | "verify" | "google";
const STEPS: Step[] = ["details", "password", "verify"];

/**
 * Create an account (prototype), adapted from the reference account app's three-step sign-up:
 * the details (an optional name and an example email, with Google and Phone beside them), a
 * password with its rules ticked as they're met, then the email code. Nothing else is asked
 * (no birth date, school or phone): age, consent and the fields an account needs are not decided.
 * No account is created and nothing is sent; the password is discarded. A verified demo account
 * goes on to `?next=` or the welcome steps.
 */
export function SignUpFlow() {
  const next = useNextPath();
  const router = useRouter();
  const account = useDemoAccount();
  const finishSignIn = useFinishSignIn(next);
  const [step, setStep] = useState<Step>("details");
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [code, setCode] = useState("");
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const resendWait = useResendWait();
  const { pending, run } = useDemoRequest<"create" | "verify" | "resend" | "google" | "account">();
  const emailCheck = useCheck(email, demoEmailError);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const rulesId = useId();


  const toStep = (to: Step, dir?: "forward" | "back") => {
    setError(null);
    setPasswordError(null);
    setCodeError(null);
    setInfo(null);
    setDirection(dir ?? (STEPS.indexOf(to) < STEPS.indexOf(step) || to === "details" ? "back" : "forward"));
    setStep(to);
  };

  const submitDetails = (event: FormEvent) => {
    event.preventDefault();
    if (!emailCheck.check()) {
      emailRef.current?.focus();
      return;
    }
    toStep("password", "forward");
  };

  const submitPassword = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    setError(null);
    const problem = newPasswordProblem(password);
    if (problem) {
      setPasswordError(problem);
      passwordRef.current?.focus();
      return;
    }
    setPasswordError(null);
    run("create", () => {
      const address = email.trim().toLowerCase();
      setPassword("");
      // An unverified demo account in this tab (a name and an example address; never the password).
      demoAccountStore.write({ name: name.trim().slice(0, 60) || nameFromEmail(address), email: address, verified: false });
      setCode("");
      resendWait.start();
      toStep("verify", "forward");
    });
  };

  const differentEmail = () => {
    demoAccountStore.write(null);
    setCode("");
    setVerified(false);
    resendWait.stop();
    toStep("details", "back");
    window.setTimeout(() => emailRef.current?.focus());
  };

  const resend = () => {
    if (pending || resendWait.waiting) return;
    setError(null);
    setInfo(null);
    setCodeError(null);
    run("resend", () => {
      setCode("");
      setInfo(`We sent a new code to ${email.trim()}. Demo: nothing was sent; the code is still ${DEMO_CODE}.`);
      resendWait.start();
      window.setTimeout(() => codeRef.current?.focus());
    });
  };

  const verify = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    setError(null);
    setInfo(null);
    if (code.length !== 6) {
      setCodeError(codeProblem(code, "email"));
      codeRef.current?.focus();
      return;
    }
    setCodeError(null);
    run("verify", () => {
      const problem = codeProblem(code, "email");
      if (problem) {
        setCodeError(problem);
        window.setTimeout(() => codeRef.current?.focus());
        return;
      }
      const address = email.trim().toLowerCase();
      demoAccountStore.write({ name: name.trim().slice(0, 60) || nameFromEmail(address), email: address, verified: true });
      setVerified(true);
      // A new account: the welcome steps (board, qualification, subjects), unless a page asked to come back.
      router.push(next ?? routes.learnWelcome());
      return "keep";
    });
  };

  const formError = error ? (
    <div className="au-msg">
      <AuthAlert>{error}</AuthAlert>
    </div>
  ) : null;
  // No step counter on "Continue with Google" or "You’re signed in" (not a step of sign-up, QA-32).
  const progress = step === "google" ? undefined : `Step ${STEPS.indexOf(step) + 1} of ${STEPS.length}`;
  const loading = pending !== null && pending !== "google";
  const status =
    pending === "create"
      ? "Creating a demo account in this tab. Nothing is sent."
      : pending === "resend"
        ? "Sending a new code. Demo: nothing is sent."
        : pending === "verify"
          ? "Verifying. Demo: nothing is sent."
          : pending === "account"
            ? "Signing in to the demo. Nothing is sent."
            : undefined;

  let view: { step: string; title: string; subtitle?: ReactNode; body: ReactNode };

  if (isSignedIn(account) && account && pending === null && step === "details") {
    view = {
      step: "signed-in",
      title: "You’re signed in",
      subtitle: "This tab is using a demo account. Sign out of the demo to create another.",
      body: <SignedInBody account={account} next={next} onSignOut={() => demoAccountStore.write(null)} />,
    };
  } else if (step === "google") {
    view = {
      step,
      title: "Continue with Google",
      subtitle: "Prototype: no Google account is used and nothing is sent to Google.",
      body: (
        <div className="au-form">
          <GoogleChoice
            onAccount={(choice) => {
              if (pending) return;
              run("account", () => {
                finishSignIn(choice, choice.email === "student@example.com" ? routes.learn() : routes.learnWelcome());
                return "keep";
              });
            }}
            onFail={() => {
              toStep("details", "back");
              setError(GOOGLE_FAILED);
            }}
          />
          <Actions
            secondary={
              <AuthButton variant="ghost" size="lg" onClick={() => toStep("details", "back")}>
                Cancel
              </AuthButton>
            }
          >
            {null}
          </Actions>
          <DemoNote>
            A real Google sign-up would open Google&rsquo;s own window. Whether PapaCambridge offers Google sign-in is not decided.
          </DemoNote>
        </div>
      ),
    };
  } else if (step === "verify") {
    view = {
      step,
      title: "Verify your email",
      subtitle: (
        <>
          Check your inbox at <span className="au__em">{email.trim()}</span>. Follow the instructions in the email to continue.
        </>
      ),
      body: (
        <form onSubmit={verify} className="au-form" noValidate>
          {formError}
          {info ? (
            <div className="au-msg">
              <AuthAlert tone="success">{info}</AuthAlert>
            </div>
          ) : null}
          <CodeField
            ref={codeRef}
            id="su-code"
            label="6-digit code"
            hint="If the email has a code, enter it here."
            value={code}
            onValue={(value) => {
              setCode(value);
              setCodeError(null);
            }}
            error={codeError}
            autoFocus
          />
          <LinkRow>
            <ResendButton label="Send a new code" onClick={resend} wait={resendWait.wait} waiting={resendWait.waiting} sending={pending === "resend"} />
            <AuthButton variant="link" onClick={differentEmail}>
              Use a different email
            </AuthButton>
          </LinkRow>
          <p className="au-note au-note--spaced">
            Email says you already have an account?{" "}
            <Link href={routes.signIn(next)} className="au-text-link">
              Sign in
            </Link>
          </p>
          <Actions
            secondary={
              verified ? (
                <p role="status" className="au-ok au-msg-in">
                  <CircleCheck width={18} height={18} strokeWidth={2} aria-hidden="true" /> Email verified
                </p>
              ) : null
            }
          >
            <SubmitButton label="Verify email" pendingLabel="Verifying…" pending={pending === "verify"} />
          </Actions>
          <DemoNote>
            <b>Demo:</b> no email was sent. Enter {DEMO_CODE}; any other code shows the error.
          </DemoNote>
        </form>
      ),
    };
  } else if (step === "password") {
    view = {
      step,
      title: "Create a strong password",
      subtitle: <EmailChip email={email.trim()} onClick={() => toStep("details", "back")} />,
      body: (
        <form onSubmit={submitPassword} className="au-form" noValidate>
          {formError}
          <input type="email" name="email" autoComplete="username" value={email.trim()} readOnly hidden />
          <AuthField
            ref={passwordRef}
            id="su-password"
            label="Password"
            type={shown ? "text" : "password"}
            autoComplete="new-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setPasswordError(null);
            }}
            error={passwordError}
            describedByExtra={rulesId}
            maxLength={128}
            autoFocus
          />
          <PasswordRules id={rulesId} password={password} />
          <ShowPassword shown={shown} onShown={setShown} />
          <p className="au-fine au-fine--terms">
            At launch, creating an account will mean accepting the PapaCambridge{" "}
            <Link href={routes.legal("terms")} className="au-text-link">
              Terms
            </Link>{" "}
            and{" "}
            <Link href={routes.legal("privacy")} className="au-text-link">
              Privacy Policy
            </Link>
            ; both are drafts awaiting legal review.
          </p>
          <Actions
            secondary={
              <AuthButton variant="ghost" size="lg" onClick={() => toStep("details", "back")}>
                Back
              </AuthButton>
            }
          >
            <SubmitButton label="Create account" pendingLabel="Creating account…" pending={pending === "create"} />
          </Actions>
        </form>
      ),
    };
  } else {
    view = {
      step: "details",
      title: "Create a PapaCambridge Account",
      subtitle: `For your products, ${STUDENT_PLAN} and saved work. Browsing stays open to everyone.`,
      body: (
        <form onSubmit={submitDetails} className="au-form au-form--gap" noValidate>
          {error ? <AuthAlert>{error}</AuthAlert> : null}
          <AuthField
            id="su-name"
            label="Name"
            optional
            autoComplete="name"
            enterKeyHint="next"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={60}
            autoFocus
          />
          <AuthField
            ref={emailRef}
            id="su-email"
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            onBlur={emailCheck.onBlur}
            error={emailCheck.error}
            maxLength={120}
          />
          <Divider />
          <Providers
            onGoogle={() => {
              if (pending) return;
              setError(null);
              run("google", () => toStep("google", "forward"));
            }}
            onPhone={() => router.push(signInWith("phone", next))}
            googleBusy={pending === "google"}
          />
          <Actions
            secondary={
              <Link href={routes.signIn(next)} className="au-link">
                Sign in instead
              </Link>
            }
          >
            <SubmitButton label="Continue" pendingLabel="Continuing…" />
          </Actions>
          <DemoNote>
            <b>Prototype:</b> example addresses only, such as student@example.com. No account is created and nothing is sent or
            stored on a server. Minimum age, parental consent and the details an account needs are not decided, so nothing else
            is asked.
          </DemoNote>
        </form>
      ),
    };
  }

  return (
    <AuthStep step={view.step} title={view.title} subtitle={view.subtitle} progress={view.step === "signed-in" ? undefined : progress} direction={direction} loading={loading} status={status}>
      {view.body}
    </AuthStep>
  );
}
