"use client";

import { SAMPLE_STUDENT, demoAccountStore, isSignedIn, useDemoAccount } from "@/lib/demo-state";
import {
  checkPassword,
  codeProblem,
  DEMO_CODE,
  DEMO_PHONE_COUNTRY,
  DEMO_TWO_STEP_EMAIL,
  DEMO_WRONG_EMAIL,
  demoEmailError,
  isSamplePhone,
  phoneForDisplay,
  phoneProblem,
  SAMPLE_PHONE,
} from "@/lib/demo-auth";
import { routes } from "@/lib/routes";
import { Mail } from "lucide-react";
import Link from "next/link";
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
  PhoneField,
  Providers,
  RememberDevice,
  ResendButton,
  ShowPassword,
  Spinner,
  SubmitButton,
  useCheck,
  useDemoRequest,
  useNextPath,
  useResendWait,
  useSearchParam,
} from "./auth-kit";
import { GOOGLE_FAILED, GoogleChoice, SecondFactor, SignedInBody, useFinishSignIn } from "./shared-steps";

type Step = "email" | "password" | "code" | "google" | "mfa" | "phone" | "phone-code" | "phone-email" | "phone-email-code";
type Pending = "send" | "resend" | "password" | "code" | "google" | "account" | "mfa" | "phone-send" | "phone-code" | "phone-email" | "phone-email-code";

const STATUS: Record<Pending, string> = {
  send: "Sending a code. Demo: nothing is sent.",
  resend: "Sending a new code. Demo: nothing is sent.",
  password: "Signing in to the demo. Nothing is sent.",
  code: "Signing in to the demo. Nothing is sent.",
  google: "Opening the Google prototype.",
  account: "Signing in to the demo. Nothing is sent.",
  mfa: "Signing in to the demo. Nothing is sent.",
  "phone-send": "Sending a code. Demo: no text message is sent.",
  "phone-code": "Signing in to the demo. Nothing is sent.",
  "phone-email": "Sending a code. Demo: nothing is sent.",
  "phone-email-code": "Verifying. Demo: nothing is sent.",
};

/**
 * Sign in (prototype), adapted from the reference account app's email-first sign-in: the email
 * first, with Google and Phone beside it and "Remember this device"; then the password or a code
 * emailed to the student (the code is the main way in until a password is typed); 2-Step
 * Verification where the demo asks for it. Google and Phone are prototypes with their own
 * screens. Every outcome comes from `lib/demo-auth.ts`; nothing is sent, checked or stored, and
 * success writes only a demo name and example address to this tab, then returns to `?next=`
 * (validated) or the learner area.
 */
export function SignInFlow() {
  const next = useNextPath();
  const method = useSearchParam("method");
  const codeFirst = method === "code";
  const account = useDemoAccount();
  const finishSignIn = useFinishSignIn(next);

  const [step, setStep] = useState<Step>("email");
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [remember, setRemember] = useState(true);
  const resendWait = useResendWait();
  // Phone (prototype)
  const [country, setCountry] = useState(DEMO_PHONE_COUNTRY);
  const [national, setNational] = useState("");
  const [phoneEmail, setPhoneEmail] = useState("");
  const [phoneName, setPhoneName] = useState("");

  const { pending, run } = useDemoRequest<Pending>();
  const emailCheck = useCheck(email, demoEmailError);
  const phoneCheck = useCheck(national, (value) => phoneProblem(country, value));
  const phoneEmailCheck = useCheck(phoneEmail, demoEmailError);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const phoneEmailRef = useRef<HTMLInputElement>(null);
  const emailForm = useId();

  // `/sign-in?method=phone` (the sign-up page's Phone button) opens the phone screens. The query is
  // read after hydration, so the step follows it when it arrives (adjusted while rendering).
  const [seenMethod, setSeenMethod] = useState<string | null>(null);
  if (method !== seenMethod) {
    setSeenMethod(method);
    if (method === "phone" && step === "email") setStep("phone");
  }

  const toStep = (to: Step, dir: "forward" | "back" = "forward") => {
    setError(null);
    setPasswordError(null);
    setCodeError(null);
    setInfo(null);
    setDirection(dir);
    setStep(to);
  };
  const startResendWait = resendWait.start;
  const focusLater = (ref: { current: HTMLInputElement | null }) => window.setTimeout(() => ref.current?.focus());

  /** After the password or a code: 2-Step Verification for the demo address that asks for it, else in. */
  const afterFirstFactor = (): "keep" | void => {
    setPassword("");
    setCode("");
    if (process.env.PC_FIXTURES === "1" && email.trim().toLowerCase() === DEMO_TWO_STEP_EMAIL) {
      toStep("mfa");
      return;
    }
    finishSignIn({ email });
    return "keep";
  };

  /* ---------- email ---------- */

  const submitEmail = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    if (!emailCheck.check()) {
      emailRef.current?.focus();
      return;
    }
    if (codeFirst) sendCode();
    else toStep("password");
  };

  /** Emails a 6-digit sign-in code (demo: none is sent). The answer is the same for every address. */
  const sendCode = () => {
    if (pending) return;
    setError(null);
    setPasswordError(null);
    run("send", () => {
      setPassword("");
      setCode("");
      startResendWait();
      toStep("code");
    });
  };

  const resendCode = (then: () => void, target: string) => {
    if (pending || resendWait.waiting) return;
    setError(null);
    setInfo(null);
    setCodeError(null);
    run("resend", () => {
      setCode("");
      setInfo(`We sent a new code to ${target}. Demo: nothing was sent; the code is still ${DEMO_CODE}.`);
      startResendWait();
      then();
      focusLater(codeRef);
    });
  };

  const submitCode = (event: FormEvent) => {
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
    run("code", () => {
      const problem = codeProblem(code, "email");
      if (problem) {
        setCodeError(problem);
        focusLater(codeRef);
        return;
      }
      return afterFirstFactor();
    });
  };

  const submitPassword = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    setError(null);
    if (!password) {
      setPasswordError("Enter your password.");
      passwordRef.current?.focus();
      return;
    }
    setPasswordError(null);
    run("password", () => {
      if (checkPassword(email) === "wrong") {
        setPassword("");
        setPasswordError("Wrong password. Try again or choose Forgot password to reset it.");
        focusLater(passwordRef);
        return;
      }
      return afterFirstFactor();
    });
  };

  /* ---------- Google (prototype) ---------- */

  const google = () => {
    if (pending) return;
    setError(null);
    run("google", () => toStep("google"));
  };

  /* ---------- Phone (prototype) ---------- */

  const shownPhone = phoneForDisplay(country, national);

  const submitNumber = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    setError(null);
    if (!phoneCheck.check()) {
      phoneRef.current?.focus();
      return;
    }
    run("phone-send", () => {
      setCode("");
      startResendWait();
      toStep("phone-code");
    });
  };

  const submitPhoneCode = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    setError(null);
    setInfo(null);
    if (code.length !== 6) {
      setCodeError(codeProblem(code, "text"));
      codeRef.current?.focus();
      return;
    }
    setCodeError(null);
    run("phone-code", () => {
      const problem = codeProblem(code, "text");
      if (problem) {
        setCodeError(problem);
        focusLater(codeRef);
        return;
      }
      setCode("");
      // The sample number belongs to the sample student; any other (fictional) number is new.
      if (isSamplePhone(country, national)) {
        finishSignIn({ email: SAMPLE_STUDENT.email, name: SAMPLE_STUDENT.name });
        return "keep";
      }
      toStep("phone-email");
    });
  };

  const submitPhoneEmail = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    setError(null);
    if (!phoneEmailCheck.check()) {
      phoneEmailRef.current?.focus();
      return;
    }
    run("phone-email", () => {
      setCode("");
      startResendWait();
      toStep("phone-email-code");
    });
  };

  const submitPhoneEmailCode = (event: FormEvent) => {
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
    run("phone-email-code", () => {
      const problem = codeProblem(code, "email");
      if (problem) {
        setCodeError(problem);
        focusLater(codeRef);
        return;
      }
      setNational("");
      finishSignIn({ email: phoneEmail, name: phoneName });
      return "keep";
    });
  };

  const leavePhone = () => {
    setNational("");
    setPhoneEmail("");
    setPhoneName("");
    phoneCheck.reset();
    phoneEmailCheck.reset();
    toStep("email", "back");
  };

  /* ---------- views ---------- */

  const messages = (
    <>
      {error ? (
        <div className="au-msg">
          <AuthAlert>{error}</AuthAlert>
        </div>
      ) : null}
      {info ? (
        <div className="au-msg">
          <AuthAlert tone="success">{info}</AuthAlert>
        </div>
      ) : null}
    </>
  );
  const loading = pending !== null && pending !== "google";
  const status = pending ? STATUS[pending] : undefined;
  const card = { direction, loading, status };

  let view: { step: string; title: string; subtitle?: ReactNode; body: ReactNode };

  if (isSignedIn(account) && pending === null && step === "email" && account) {
    view = {
      step: "signed-in",
      title: "You’re signed in",
      subtitle: "This tab is using a demo account.",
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
                finishSignIn(choice);
                return "keep";
              });
            }}
            onFail={() => {
              toStep("email", "back");
              setError(GOOGLE_FAILED);
            }}
          />
          <Actions
            secondary={
              <AuthButton variant="ghost" size="lg" onClick={() => toStep("email", "back")}>
                Cancel
              </AuthButton>
            }
          >
            {null}
          </Actions>
          <DemoNote>
            A real Google sign-in would open Google&rsquo;s own window. Whether PapaCambridge offers Google sign-in is not decided.
          </DemoNote>
        </div>
      ),
    };
  } else if (step === "mfa") {
    view = {
      step,
      title: "2-Step Verification",
      subtitle: "To help keep your account safe, PapaCambridge wants to make sure it’s really you.",
      body: (
        <SecondFactor
          remember={remember}
          onRemember={setRemember}
          onDone={() => {
            run("mfa", () => {
              finishSignIn({ email });
              return "keep";
            });
          }}
        />
      ),
    };
  } else if (step === "code") {
    view = {
      step,
      title: "Check your email",
      subtitle: (
        <EmailChip
          email={email.trim()}
          onClick={() => {
            setCode("");
            toStep("email", "back");
          }}
        />
      ),
      body: (
        <form onSubmit={submitCode} className="au-form" noValidate>
          {messages}
          <CodeField
            ref={codeRef}
            id="si-code"
            label="Enter the 6-digit code we emailed you"
            hint="Can’t find it? Check your spam folder."
            value={code}
            onValue={(value) => {
              setCode(value);
              setCodeError(null);
            }}
            error={codeError}
            autoFocus
          />
          <LinkRow>
            <ResendButton label="Send a new code" onClick={() => resendCode(() => undefined, email.trim())} wait={resendWait.wait} waiting={resendWait.waiting} sending={pending === "resend"} />
            <AuthButton
              variant="link"
              onClick={() => {
                setCode("");
                toStep("password", "back");
              }}
            >
              Use your password instead
            </AuthButton>
          </LinkRow>
          <Actions>
            <SubmitButton label="Sign in" pendingLabel="Signing in…" pending={pending === "code"} />
          </Actions>
          <DemoNote>
            <b>Demo:</b> no email was sent. Enter {DEMO_CODE}; any other code shows the error.
          </DemoNote>
        </form>
      ),
    };
  } else if (step === "password") {
    // The emailed code is the obvious way in, so nobody depends on remembering a password; a
    // password typed (or filled by a password manager) takes over the main button.
    const passwordMain = password.length > 0;
    const codeChoice = (
      <div className="au-form">
        <AuthButton size="lg" variant={passwordMain ? "outline" : "primary"} onClick={sendCode} aria-disabled={pending === "send" || undefined} className="au-btn--block">
          {pending === "send" ? <Spinner /> : <Mail aria-hidden="true" />}
          {pending === "send" ? "Sending a code…" : "Email me a code"}
        </AuthButton>
        <p className="au-hint-line">We&rsquo;ll email you a 6-digit code to sign in. No password needed.</p>
      </div>
    );
    view = {
      step,
      title: "Welcome",
      subtitle: (
        <EmailChip
          email={email.trim()}
          onClick={() => {
            setPassword("");
            toStep("email", "back");
          }}
        />
      ),
      body: (
        <>
          {messages}
          {codeChoice}
          <Divider label="or use your password" />
          <form onSubmit={submitPassword} className="au-form" noValidate>
            {/* For password managers: the account this password belongs to. */}
            <input type="email" name="email" autoComplete="username" value={email.trim()} readOnly hidden />
            <AuthField
              ref={passwordRef}
              id="si-password"
              label="Password"
              type={shown ? "text" : "password"}
              autoComplete="current-password"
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
              maxLength={128}
            />
            <ShowPassword shown={shown} onShown={setShown} />
            <Actions
              secondary={
                <Link href={routes.forgotPassword(next)} className="au-link">
                  Forgot password?
                </Link>
              }
            >
              <SubmitButton label="Sign in" pendingLabel="Signing in…" pending={pending === "password"} variant={passwordMain ? "primary" : "outline"} />
            </Actions>
            <DemoNote>
              <b>Demo:</b> any password signs in.{" "}
              {process.env.PC_FIXTURES === "1" ? (
                <>
                  {DEMO_WRONG_EMAIL} shows a wrong password and {DEMO_TWO_STEP_EMAIL} asks for 2-Step Verification.{" "}
                </>
              ) : null}
              Passwords are never kept or sent.
            </DemoNote>
          </form>
        </>
      ),
    };
  } else if (step === "phone") {
    view = {
      step,
      title: "Sign in with your phone",
      subtitle: "We’ll text you a code.",
      body: (
        <form onSubmit={submitNumber} className="au-form" noValidate>
          {messages}
          <PhoneField
            ref={phoneRef}
            country={country}
            onCountry={setCountry}
            value={national}
            onValue={setNational}
            onBlur={phoneCheck.onBlur}
            error={phoneCheck.error}
            autoFocus
          />
          <Actions
            secondary={
              <AuthButton variant="ghost" size="lg" onClick={leavePhone}>
                Back
              </AuthButton>
            }
          >
            <SubmitButton label="Send code" pendingLabel="Sending code…" pending={pending === "phone-send"} />
          </Actions>
          <DemoNote>
            <b>Prototype:</b> no text message is sent and the number isn&rsquo;t kept. Only numbers reserved for fiction work:{" "}
            {process.env.PC_FIXTURES === "1" ? (
              <>
                {SAMPLE_PHONE.national} is the sample student&rsquo;s, and any other 07700 900xxx number starts a new account.
              </>
            ) : (
              <>any 07700 900xxx number starts a new account.</>
            )}
            Whether PapaCambridge offers phone sign-in is not decided.
          </DemoNote>
        </form>
      ),
    };
  } else if (step === "phone-code") {
    view = {
      step,
      title: "Enter the code",
      subtitle: (
        <>
          We texted a 6-digit code to <span className="au__em au__nowrap">{shownPhone}</span>.
        </>
      ),
      body: (
        <form onSubmit={submitPhoneCode} className="au-form" noValidate>
          {messages}
          <CodeField
            ref={codeRef}
            id="si-phone-code"
            label="6-digit code"
            value={code}
            onValue={(value) => {
              setCode(value);
              setCodeError(null);
            }}
            error={codeError}
            autoFocus
          />
          <LinkRow>
            <ResendButton label="Send a new code" onClick={() => resendCode(() => undefined, shownPhone)} wait={resendWait.wait} waiting={resendWait.waiting} sending={pending === "resend"} />
            <AuthButton variant="link" onClick={() => toStep("phone", "back")}>
              Use a different number
            </AuthButton>
          </LinkRow>
          <Actions>
            <SubmitButton label="Sign in" pendingLabel="Signing in…" pending={pending === "phone-code"} />
          </Actions>
          <DemoNote>
            <b>Demo:</b> no text message was sent. Enter {DEMO_CODE}; any other code shows the error.
          </DemoNote>
        </form>
      ),
    };
  } else if (step === "phone-email") {
    view = {
      step,
      title: "Add your email",
      subtitle: (
        <>
          <span className="au__em au__nowrap">{shownPhone}</span> isn&rsquo;t linked to a PapaCambridge Account yet. Enter your
          account&rsquo;s email to add this number to it, or a new email to create one.
        </>
      ),
      body: (
        <form onSubmit={submitPhoneEmail} className="au-form au-form--gap" noValidate>
          {messages}
          <AuthField
            ref={phoneEmailRef}
            id="si-phone-email"
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            value={phoneEmail}
            onChange={(event) => setPhoneEmail(event.target.value)}
            onBlur={phoneEmailCheck.onBlur}
            error={phoneEmailCheck.error}
            hint="We’ll email you a code to confirm it."
            maxLength={120}
            autoFocus
          />
          <AuthField
            id="si-phone-name"
            label="Name"
            optional
            autoComplete="name"
            enterKeyHint="send"
            value={phoneName}
            onChange={(event) => setPhoneName(event.target.value)}
            hint="For a new account. An existing account keeps its name."
            maxLength={60}
          />
          <Actions
            secondary={
              <AuthButton variant="ghost" size="lg" onClick={leavePhone}>
                Cancel
              </AuthButton>
            }
          >
            <SubmitButton label="Continue" pendingLabel="Sending…" pending={pending === "phone-email"} />
          </Actions>
        </form>
      ),
    };
  } else if (step === "phone-email-code") {
    view = {
      step,
      title: "Verify your email",
      subtitle: (
        <>
          Enter the 6-digit code we sent to <span className="au__em">{phoneEmail.trim()}</span>.
        </>
      ),
      body: (
        <form onSubmit={submitPhoneEmailCode} className="au-form" noValidate>
          {messages}
          <CodeField
            ref={codeRef}
            id="si-phone-email-code"
            label="6-digit code"
            value={code}
            onValue={(value) => {
              setCode(value);
              setCodeError(null);
            }}
            error={codeError}
            autoFocus
          />
          <LinkRow>
            <ResendButton label="Send a new code" onClick={() => resendCode(() => undefined, phoneEmail.trim())} wait={resendWait.wait} waiting={resendWait.waiting} sending={pending === "resend"} />
            <AuthButton variant="link" onClick={() => toStep("phone-email", "back")}>
              Use a different email
            </AuthButton>
          </LinkRow>
          <Actions>
            <SubmitButton label="Verify email" pendingLabel="Verifying…" pending={pending === "phone-email-code"} />
          </Actions>
          <DemoNote>
            <b>Demo:</b> no email was sent. Enter {DEMO_CODE}.
          </DemoNote>
        </form>
      ),
    };
  } else {
    view = {
      step: "email",
      title: codeFirst ? "Sign in with a code" : "Sign in",
      subtitle: codeFirst ? "We’ll email you a 6-digit code. No password needed." : "Use your PapaCambridge Account",
      body: (
        <>
          <form id={emailForm} onSubmit={submitEmail} className="au-form au-form--gap" noValidate>
            {error ? <AuthAlert>{error}</AuthAlert> : null}
            <AuthField
              ref={emailRef}
              id="si-email"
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
              autoFocus
            />
          </form>
          <Divider />
          <Providers onGoogle={google} onPhone={() => toStep("phone")} googleBusy={pending === "google"} />
          <RememberDevice checked={remember} onChange={setRemember} className="au-remember--spaced" />
          <Actions
            secondary={
              <Link href={routes.signUp(next)} className="au-link">
                Create account
              </Link>
            }
          >
            <SubmitButton
              form={emailForm}
              label={codeFirst ? "Send code" : "Continue"}
              pendingLabel={codeFirst ? "Sending code…" : "Continuing…"}
              pending={pending === "send"}
            />
          </Actions>
        </>
      ),
    };
  }

  return (
    <AuthStep step={view.step} title={view.title} subtitle={view.subtitle} {...card}>
      {view.body}
    </AuthStep>
  );
}
