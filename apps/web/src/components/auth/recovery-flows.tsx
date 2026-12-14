"use client";

import { useHydrated } from "@/lib/tab-store";
import {
  codeProblem,
  DEMO_CODE,
  DEMO_RESET_TOKEN,
  DEMO_VERIFY_TOKEN,
  demoEmailError,
  newPasswordProblem,
} from "@/lib/demo-auth";
import { demoAccountStore, useDemoAccount } from "@/lib/demo-state";
import { nextLabel } from "@/lib/next-path";
import { routes } from "@/lib/routes";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { AuthStep } from "./auth-frame";
import {
  Actions,
  AuthAlert,
  AuthButton,
  AuthField,
  CodeField,
  DemoNote,
  LinkRow,
  PasswordRules,
  ResendButton,
  SubmitButton,
  useCheck,
  useDemoRequest,
  useNextPath,
  useResendWait,
  useSearchParam,
} from "./auth-kit";
import { signInWith } from "./shared-steps";

/** A link styled as the step's main button. */
function ButtonLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link className="au-btn au-btn--primary au-btn--lg au-submit" href={href}>
      {children}
    </Link>
  );
}

/**
 * Reads a link's one-time `token` once, keeps it in memory and takes it out of the address bar and
 * history (as a real reset or verification link should be). `undefined` until the page has read it.
 */
function useLinkToken(): string | null | undefined {
  const hydrated = useHydrated();
  const fromUrl = useSearchParam("token");
  const [kept, setKept] = useState<string | null>(null);
  // Kept once read (adjusted while rendering), so taking it out of the address bar loses nothing.
  if (fromUrl !== null && fromUrl !== kept) setKept(fromUrl);
  useEffect(() => {
    if (fromUrl === null) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("token");
    try {
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // Throttled by the browser: the token stays in the address bar, nothing else changes.
    }
  }, [fromUrl]);
  return hydrated ? (kept ?? fromUrl) : undefined;
}

/* ---------- Forgot password ---------- */

/**
 * Forgot password (prototype). The answer is the same whether or not an account uses the address
 * (no account enumeration), and no email is sent: the demo offers its reset link on screen.
 */
export function ForgotPasswordFlow() {
  const next = useNextPath();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const emailCheck = useCheck(email, demoEmailError);
  const emailRef = useRef<HTMLInputElement>(null);
  const { pending, run } = useDemoRequest<"send">();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    if (!emailCheck.check()) {
      emailRef.current?.focus();
      return;
    }
    run("send", () => setSent(true));
  };

  return (
    <AuthStep
      step={sent ? "sent" : "ask"}
      title={sent ? "Check your email" : "Reset your password"}
      subtitle={sent ? undefined : "Enter your email and we’ll send you a link to choose a new password."}
      loading={pending !== null}
      status="Sending. Demo: no email is sent."
    >
      {sent ? (
        <div className="au-form au-form--gap">
          <AuthAlert tone="success" title="Check your email">
            If <span className="au__em">{email.trim()}</span> has a PapaCambridge Account, a reset link is on its way.
          </AuthAlert>
          <p className="au-note">
            <b className="au__em">Demo:</b> no email was sent.{" "}
            <Link href={routes.resetPassword(DEMO_RESET_TOKEN)} className="au-text-link">
              Open the demo reset link
            </Link>
          </p>
          <Link href={routes.signIn(next)} className="au-link au-start">
            Back to sign in
          </Link>
          <DemoNote>
            The same message shows whether or not an account uses the address, so this form can&rsquo;t reveal who has one. How
            long a reset link works is not decided.
          </DemoNote>
        </div>
      ) : (
        <form onSubmit={submit} className="au-form" noValidate>
          <AuthField
            ref={emailRef}
            id="fp-email"
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            onBlur={emailCheck.onBlur}
            error={emailCheck.error}
            maxLength={120}
            autoFocus
          />
          <Actions
            secondary={
              <Link href={routes.signIn(next)} className="au-link">
                Back to sign in
              </Link>
            }
          >
            <SubmitButton label="Send reset link" pendingLabel="Sending…" pending={pending === "send"} />
          </Actions>
          <p className="au-sep">
            Just want to get in?{" "}
            <Link href={signInWith("code", next)} className="au-text-link">
              Sign in with a code we email you
            </Link>{" "}
            instead, no password needed.
          </p>
          <DemoNote>
            <b>Prototype:</b> example addresses only. No email is sent and nothing is stored.
          </DemoNote>
        </form>
      )}
    </AuthStep>
  );
}

/* ---------- Reset password ---------- */

/**
 * Choose a new password (prototype). `?token=demo` is the demo's working link; a missing token is
 * an incomplete link and any other is expired or used. The token is read once and taken out of the
 * address bar. Success changes nothing anywhere: there is no password store.
 */
export function ResetPasswordFlow() {
  const token = useLinkToken();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const confirmCheck = useCheck(confirm, (value) => (!value ? "Enter the password again." : value === password ? null : "The passwords don’t match."));
  const { pending, run } = useDemoRequest<"change">();
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const rulesId = useId();

  const reading = token === undefined;
  const linkProblem = reading
    ? null
    : token === null
      ? "This reset link is incomplete. Ask for a new one."
      : token !== DEMO_RESET_TOKEN
        ? "This reset link has expired or was already used. Ask for a new one."
        : null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (pending || reading || linkProblem) return;
    const problem = newPasswordProblem(password);
    if (problem) {
      setPasswordError(problem);
      passwordRef.current?.focus();
      return;
    }
    setPasswordError(null);
    if (!confirmCheck.check()) {
      confirmRef.current?.focus();
      return;
    }
    run("change", () => {
      setPassword("");
      setConfirm("");
      setDone(true);
    });
  };

  return (
    <AuthStep
      step={done ? "done" : "choose"}
      title={done ? "Password changed" : "Choose a new password"}
      loading={reading || pending !== null}
      status={reading ? "Checking the link." : "Changing the password. Demo: nothing is sent or stored."}
    >
      {done ? (
        <div className="au-form au-form--gap">
          <AuthAlert tone="success" title="Password changed">
            Your password was changed. Sign in with your new password.
          </AuthAlert>
          <div className="au-start">
            <ButtonLink href={routes.signIn()}>Sign in</ButtonLink>
          </div>
          <DemoNote>
            <b>Demo:</b> nothing was changed or stored. There are no real accounts or passwords.
          </DemoNote>
        </div>
      ) : (
        <form onSubmit={submit} className="au-form" noValidate>
          {linkProblem ? (
            <div className="au-msg">
              <AuthAlert>{linkProblem}</AuthAlert>
            </div>
          ) : null}
          <AuthField
            ref={passwordRef}
            id="rp-password"
            label="New password"
            type="password"
            autoComplete="new-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setPasswordError(null);
            }}
            error={passwordError}
            describedByExtra={rulesId}
            maxLength={128}
            disabled={Boolean(linkProblem)}
            autoFocus={!linkProblem}
          />
          <PasswordRules id={rulesId} password={password} />
          <AuthField
            ref={confirmRef}
            id="rp-confirm"
            fieldClassName="au-field--spaced"
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            onBlur={confirmCheck.onBlur}
            error={confirmCheck.error}
            maxLength={128}
            disabled={Boolean(linkProblem)}
          />
          <Actions
            secondary={
              <Link href={routes.forgotPassword()} className="au-link">
                Need a new link?
              </Link>
            }
          >
            <SubmitButton label="Change password" pendingLabel="Changing password…" pending={pending === "change"} disabled={Boolean(linkProblem)} />
          </Actions>
          <DemoNote>
            <b>Demo:</b> only the demo reset link works; any other shows the expired state. Passwords are never stored or sent.
          </DemoNote>
        </form>
      )}
    </AuthStep>
  );
}

/* ---------- Verify email ---------- */

/**
 * Email verification (prototype), where a verification email's link lands:
 * - `?token=demo`: the demo link opened, so the demo account in this tab is verified;
 * - `?status=expired` or any other token: the expired link;
 * - otherwise an unverified demo account in this tab enters the emailed code (checkout sends
 *   students here), a verified one is told so, and with none there is nothing to verify.
 * Nothing is sent; a verified account goes on to `?next=` or the welcome steps.
 */
export function VerifyEmailFlow() {
  const next = useNextPath();
  const router = useRouter();
  const hydrated = useHydrated();
  const account = useDemoAccount();
  const status = useSearchParam("status");
  const token = useLinkToken();
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const resendWait = useResendWait();
  const { pending, run } = useDemoRequest<"verify" | "resend">();
  const codeRef = useRef<HTMLInputElement>(null);

  // The demo link verifies the demo account in this tab, if there is one waiting.
  useEffect(() => {
    if (token !== DEMO_VERIFY_TOKEN) return;
    const current = demoAccountStore.read();
    if (current && !current.verified) demoAccountStore.write({ ...current, verified: true });
  }, [token]);

  const reading = !hydrated || token === undefined;
  const expired = status === "expired" || (typeof token === "string" && token !== DEMO_VERIFY_TOKEN);
  const continueHref = next ?? routes.learnWelcome();
  const continueLabel = next ? `Continue to ${nextLabel(next)}` : "Set up my learning";

  const verify = (event: FormEvent) => {
    event.preventDefault();
    if (pending || !account) return;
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
      demoAccountStore.write({ ...account, verified: true });
      router.push(continueHref);
      return "keep";
    });
  };

  const resend = () => {
    if (pending || resendWait.waiting || !account) return;
    setInfo(null);
    setCodeError(null);
    run("resend", () => {
      setCode("");
      setInfo(`We sent a new code to ${account.email}. Demo: nothing was sent; the code is still ${DEMO_CODE}.`);
      resendWait.start();
      window.setTimeout(() => codeRef.current?.focus());
    });
  };

  let view: { step: string; title: string; subtitle?: ReactNode; body: ReactNode };
  if (reading) {
    view = { step: "checking", title: "Verify your email", body: null };
  } else if (expired) {
    view = {
      step: "expired",
      title: "Verify your email",
      body: (
        <div className="au-form au-form--gap">
          <AuthAlert>This verification link has expired or was already used. {account ? "Ask for a new code below." : "Sign in to get a new one."}</AuthAlert>
          <div className="au-start">
            {account && !account.verified ? (
              <ButtonLink href={routes.verifyEmail({ next })}>Get a new code</ButtonLink>
            ) : (
              <ButtonLink href={routes.signIn(next)}>Sign in</ButtonLink>
            )}
          </div>
          <DemoNote>
            <b>Demo state:</b> any verification link except the demo one shows this. How long links work is not decided.
          </DemoNote>
        </div>
      ),
    };
  } else if (account?.verified) {
    view = {
      step: "done",
      title: "Verify your email",
      body: (
        <div className="au-form au-form--gap">
          <AuthAlert tone="success" title="Email verified">
            <span className="au__em">{account.email}</span> is verified, and you&rsquo;re signed in as {account.name}.
          </AuthAlert>
          <div className="au-start">
            <ButtonLink href={continueHref}>{continueLabel}</ButtonLink>
          </div>
          <DemoNote>Nothing was sent or stored on a server: the demo account lives in this tab only.</DemoNote>
        </div>
      ),
    };
  } else if (account) {
    view = {
      step: "verify",
      title: "Verify your email",
      subtitle: (
        <>
          Check your inbox at <span className="au__em">{account.email}</span>. Follow the instructions in the email to continue.
        </>
      ),
      body: (
        <form onSubmit={verify} className="au-form" noValidate>
          {info ? (
            <div className="au-msg">
              <AuthAlert tone="success">{info}</AuthAlert>
            </div>
          ) : null}
          <CodeField
            ref={codeRef}
            id="ve-code"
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
            <AuthButton
              variant="link"
              onClick={() => {
                demoAccountStore.write(null);
                router.push(routes.signUp(next));
              }}
            >
              Use a different email
            </AuthButton>
          </LinkRow>
          <Actions>
            <SubmitButton label="Verify email" pendingLabel="Verifying…" pending={pending === "verify"} />
          </Actions>
          <DemoNote>
            <b>Demo:</b> no email was sent. Enter {DEMO_CODE}, or open the{" "}
            <Link href={`/verify-email?token=${DEMO_VERIFY_TOKEN}${next ? `&next=${encodeURIComponent(next)}` : ""}`} className="au-text-link">
              demo verification link
            </Link>
            .
          </DemoNote>
        </form>
      ),
    };
  } else {
    view = {
      step: "none",
      title: "Verify your email",
      body: (
        <div className="au-form au-form--gap">
          <AuthAlert tone="info" title="Nothing to verify">
            There&rsquo;s no account in this tab waiting for verification. Verification links are for new accounts.
          </AuthAlert>
          <Actions
            secondary={
              <Link href={routes.signIn(next)} className="au-link">
                Sign in
              </Link>
            }
          >
            <ButtonLink href={routes.signUp(next)}>Create account</ButtonLink>
          </Actions>
        </div>
      ),
    };
  }

  return (
    <AuthStep
      step={view.step}
      title={view.title}
      subtitle={view.subtitle}
      loading={reading || pending !== null}
      status={reading ? "Checking the link." : pending === "resend" ? "Sending a new code. Demo: nothing is sent." : "Verifying. Demo: nothing is sent."}
    >
      {view.body}
    </AuthStep>
  );
}
