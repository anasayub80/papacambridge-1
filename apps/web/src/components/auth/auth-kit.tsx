"use client";

import { TextField, type TextFieldProps } from "@/components/forms/fields";
import { AUTH_PENDING_MS, initials, passwordRules, RESEND_SECONDS } from "@/lib/demo-auth";
import { safeNextPath } from "@/lib/next-path";
import { COUNTRIES, countryByIso, splitInternational } from "@/lib/phone-numbers";
import { Select } from "@papacambridge/ui/select";
import { AlertCircle, ChevronDown, ChevronsUpDown, CircleCheck, Info, Phone } from "lucide-react";
import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";

/*
 * Parts of the account steps, adapted from the reference account app's sign-in screens
 * (presentation only): the bottom row of actions, the step's submit button with its pending
 * state, the account chip, the password rules, provider buttons, the divider, messages and the
 * code and phone fields. Fields are the site's shared `TextField` in its compact layout; the
 * country list is the shared themed `Select`.
 */

/* ---------- URL and timing ---------- */

const subscribeToHistory = (onChange: () => void) => {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
};

/**
 * A query parameter, read from the address bar. The server render (and hydration) sees none, so the
 * first step's markup is in the static page with no loading state; the value arrives right after.
 */
export function useSearchParam(name: string): string | null {
  const search = useSyncExternalStore(subscribeToHistory, () => window.location.search, () => "");
  return useMemo(() => new URLSearchParams(search).get(name), [search, name]);
}

/** `?next=`, validated: a path on this site that is not an account screen. */
export function useNextPath(): string | null {
  return safeNextPath(useSearchParam("next"));
}

/**
 * A field's own error, shown from its first blur with something in it (or a submit) and kept up to
 * date while the person corrects it; an untouched empty field shows nothing.
 */
export function useCheck(value: string, validate: (value: string) => string | null) {
  const [shown, setShown] = useState(false);
  return {
    error: shown ? validate(value) : null,
    onBlur: () => {
      if (value) setShown(true);
    },
    /** Shows the error now; true when the value is fine. */
    check: () => {
      setShown(true);
      return validate(value) === null;
    },
    reset: () => setShown(false),
  };
}

/**
 * The wait before a code can be sent again: `start()` begins it; `wait` is the whole seconds left,
 * kept against the clock (not counted ticks), and `waiting` ends when it reaches zero or on `stop()`.
 */
export function useResendWait(seconds = RESEND_SECONDS) {
  const [until, setUntil] = useState<number | null>(null);
  const [wait, setWait] = useState(0);
  useEffect(() => {
    if (until === null) return;
    const timer = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((until - performance.now()) / 1000));
      setWait(left);
      if (left === 0) setUntil(null);
    }, 250);
    return () => window.clearInterval(timer);
  }, [until]);
  const start = useCallback(() => {
    setUntil(performance.now() + seconds * 1000);
    setWait(seconds);
  }, [seconds]);
  const stop = useCallback(() => {
    setUntil(null);
    setWait(0);
  }, []);
  return { wait, waiting: until !== null, start, stop };
}

/**
 * A demo request: `run(kind, then)` shows the pending state for `AUTH_PENDING_MS`, then runs `then`.
 * Nothing is sent; the pending state is the prototype's stand-in for a real request and is labelled
 * so in each step's status text. Cleared on unmount.
 */
export function useDemoRequest<K extends string>() {
  const [pending, setPending] = useState<K | null>(null);
  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );
  const run = useCallback((kind: K, then: () => void | "keep") => {
    setPending(kind);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      // "keep": the step stays busy while the next page loads.
      if (then() !== "keep") setPending(null);
    }, AUTH_PENDING_MS);
  }, []);
  return { pending, run, setPending };
}

/* ---------- Buttons ---------- */

type Variant = "primary" | "outline" | "ghost" | "link";

export interface AuthButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: "md" | "lg";
}

/** The account screens' button: the neutral inverse pill (primary), an outlined pill, a quiet one, or a link. */
export const AuthButton = forwardRef<HTMLButtonElement, AuthButtonProps>(function AuthButton(
  { variant = "primary", size = "md", className = "", type = "button", children, ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} className={`au-btn au-btn--${variant} au-btn--${size} ${className}`} {...rest}>
      {children}
    </button>
  );
});

export function Spinner() {
  return <span className="au-spin" aria-hidden="true" />;
}

/**
 * The step's button. While `pending` it shows a spinner and `pendingLabel` in the same width (both
 * labels share one grid cell) and ignores further presses; the card is inert meanwhile.
 */
export function SubmitButton({
  label,
  pendingLabel,
  pending,
  variant = "primary",
  className = "",
  ...rest
}: { label: string; pendingLabel: string; pending?: boolean; variant?: Variant } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children">) {
  return (
    <AuthButton
      type="submit"
      size="lg"
      variant={variant}
      aria-disabled={pending || undefined}
      onClick={pending ? (event) => event.preventDefault() : undefined}
      className={`au-submit ${className}`}
      {...rest}
    >
      <span className="au-submit__cell">
        <span className={pending ? "is-hidden" : undefined} aria-hidden={pending || undefined}>
          {label}
        </span>
        <span className={`au-submit__pending${pending ? "" : " is-hidden"}`} aria-hidden={!pending || undefined}>
          <Spinner />
          {pendingLabel}
        </span>
      </span>
    </AuthButton>
  );
}

/** The bottom row of a step: a quiet action on the left, the step's button on the right. */
export function Actions({ secondary, children }: { secondary?: ReactNode; children: ReactNode }) {
  return (
    <div className="au-actions">
      <div className="au-actions__secondary">{secondary}</div>
      {/* Stays on the right when a narrow screen wraps the row. */}
      <div className="au-actions__main">{children}</div>
    </div>
  );
}

/** A row of link-style actions under a code field ("Send a new code", "Use a different email"). */
export function LinkRow({ children }: { children: ReactNode }) {
  return <div className="au-linkrow">{children}</div>;
}

/** "Send a new code (0:42)" while the wait runs, then the plain action. */
export function ResendButton({ label, onClick, wait, waiting, sending }: { label: string; onClick: () => void; wait: number; waiting: boolean; sending: boolean }) {
  return (
    <AuthButton variant="link" onClick={onClick} disabled={waiting} aria-disabled={sending || undefined}>
      {sending ? (
        "Sending…"
      ) : waiting ? (
        <>
          {label}{" "}
          <span aria-hidden="true" className="pc-tabular">
            ({Math.floor(wait / 60)}:{String(wait % 60).padStart(2, "0")})
          </span>
          <span className="sr-only">, available shortly</span>
        </>
      ) : (
        label
      )}
    </AuthButton>
  );
}

/* ---------- Account chip ---------- */

/** Initials in a solid accent circle. */
export function Avatar({ label, size = 24 }: { label: string; size?: number }) {
  return (
    <span className="au-avatar" aria-hidden="true" style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {label}
    </span>
  );
}

/** The email the flow is for, as a pill; choosing it goes back to change it. */
export function EmailChip({ email, onClick }: { email: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={`${email}. Use a different email`} className="au-chip">
      <Avatar label={initials(null, email)} />
      <span className="au-chip__text">{email}</span>
      <ChevronsUpDown width={14} height={14} strokeWidth={2} className="au-chip__icon" aria-hidden="true" />
    </button>
  );
}

/* ---------- Fields ---------- */

/** A field in the account screens' layout: the site's `TextField`, compact (hint and error under it). */
export const AuthField = forwardRef<HTMLInputElement, TextFieldProps>(function AuthField({ fieldClassName = "", ...props }, ref) {
  return <TextField ref={ref} compact fieldClassName={`au-field ${fieldClassName}`} {...props} />;
});

/** A 6-digit code input (numeric keyboard, one-time-code autofill). */
export const CodeField = forwardRef<
  HTMLInputElement,
  Omit<TextFieldProps, "onChange" | "value"> & { value: string; onValue: (value: string) => void }
>(function CodeField({ value, onValue, fieldClassName = "", ...rest }, ref) {
  return (
    <AuthField
      ref={ref}
      inputMode="numeric"
      autoComplete="one-time-code"
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      enterKeyHint="done"
      pattern="[0-9]*"
      maxLength={6}
      value={value}
      onChange={(event) => onValue(event.target.value.replace(/\D/g, "").slice(0, 6))}
      fieldClassName={`au-field--code ${fieldClassName}`}
      {...rest}
    />
  );
});

/** "Show password", a checkbox under the field (the field's type follows it). */
export function ShowPassword({ shown, onShown }: { shown: boolean; onShown: (value: boolean) => void }) {
  return (
    <label className="au-show">
      <input type="checkbox" checked={shown} onChange={(event) => onShown(event.target.checked)} />
      Show password
    </label>
  );
}

/** The password rules, each ticked as it's met. */
export function PasswordRules({ id, password }: { id: string; password: string }) {
  return (
    <div id={id} className="au-rules">
      <ul>
        {passwordRules(password).map((rule) => (
          <li key={rule.id} data-ok={rule.ok ? "" : undefined}>
            <span className="au-rules__mark" aria-hidden="true">
              {rule.ok ? <CircleCheck width={16} height={16} strokeWidth={2} className="au-rules__check" /> : <span className="au-rules__dot" />}
            </span>
            {rule.label}
            <span className="sr-only">{rule.ok ? " (done)" : " (not yet)"}</span>
          </li>
        ))}
      </ul>
      <p className="au-rules__note">Sample rules for this prototype; PapaCambridge&rsquo;s password rules are not decided yet.</p>
    </div>
  );
}

/**
 * A phone number with its country: the flag and calling code (the site's themed select, so every
 * browser shows the same list and screen readers hear the country's name) beside the rest of the
 * number. Typing or pasting a whole "+…" number picks its country.
 */
export const PhoneField = forwardRef<
  HTMLInputElement,
  {
    country: string;
    onCountry: (iso: string) => void;
    value: string;
    onValue: (value: string) => void;
    onBlur?: () => void;
    error?: string | null;
    autoFocus?: boolean;
    hint?: ReactNode;
  }
>(function PhoneField({ country, onCountry, value, onValue, onBlur, error, autoFocus, hint }, ref) {
  const id = useId();
  const current = countryByIso(country) ?? COUNTRIES[0]!;
  const options = useMemo(() => COUNTRIES.map((c) => ({ value: c.iso, label: `${c.name} (+${c.dial})` })), []);
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  return (
    <div className="ff ff--compact au-field au-phone" data-invalid={error ? "" : undefined}>
      <label className="ff__label" htmlFor={`${id}-number`}>
        Phone number
      </label>
      <div className="au-phone__row">
        <Select
          value={current.iso}
          onValueChange={onCountry}
          options={options}
          aria-label="Country or region"
          className="ff__control au-phone__country"
          popupClassName="au-phone__list"
        >
          <span aria-hidden="true" className="au-phone__flag">
            {current.flag}
          </span>
          <span aria-hidden="true" className="pc-tabular">
            +{current.dial}
          </span>
          <span className="sr-only">
            {current.name} (+{current.dial})
          </span>
          <ChevronDown width={14} height={14} strokeWidth={2} aria-hidden="true" className="au-phone__chev" />
        </Select>
        <input
          ref={ref}
          id={`${id}-number`}
          type="tel"
          name="tel-national"
          inputMode="tel"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="send"
          placeholder={current.iso === "US" || current.iso === "CA" ? "201 555 0123" : "07700 900123"}
          className="ff__control au-phone__number"
          value={value}
          onChange={(event) => {
            const typed = event.target.value;
            const whole = typed.trim().startsWith("+") ? splitInternational(typed, current.iso) : null;
            if (whole) {
              onCountry(whole.iso);
              onValue(whole.national);
            } else onValue(typed);
          }}
          onBlur={onBlur}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : hintId}
          maxLength={24}
          autoFocus={autoFocus}
        />
      </div>
      {!error ? (
        <div id={hintId} className="ff__hint">
          {hint ?? "Choose your country, then enter your number."}
        </div>
      ) : null}
      <div className="ff__live" aria-live="polite">
        {error ? (
          <p id={errorId} className="ff__err">
            <span>{error}</span>
          </p>
        ) : null}
      </div>
    </div>
  );
});

/* ---------- Providers ---------- */

/** Google's own multicolour mark, as a static asset (its colours are Google's, not theme tokens). */
// eslint-disable-next-line @next/next/no-img-element
const GOOGLE_ICON = <img src="/icons/google.svg" alt="" width={18} height={18} decoding="async" />;

/**
 * Google and Phone, side by side. Both are prototypes: Google opens a demo choice (no Google
 * account, popup or redirect), Phone opens the phone screens (no text message is sent).
 */
export function Providers({ onGoogle, onPhone, googleBusy }: { onGoogle: () => void; onPhone: () => void; googleBusy?: boolean }) {
  return (
    <div className="au-providers">
      <button type="button" className="au-provider" onClick={onGoogle} aria-disabled={googleBusy || undefined}>
        <span className="au-provider__icon">{googleBusy ? <Spinner /> : GOOGLE_ICON}</span>
        Google
      </button>
      <button type="button" className="au-provider" onClick={onPhone}>
        <span className="au-provider__icon">
          <Phone width={18} height={18} strokeWidth={1.6} aria-hidden="true" />
        </span>
        Phone
      </button>
    </div>
  );
}

export function Divider({ label = "or" }: { label?: string }) {
  return (
    <div className="au-divider">
      <span />
      {label}
      <span />
    </div>
  );
}

/* ---------- Messages ---------- */

const ALERT_ICONS = { danger: AlertCircle, success: CircleCheck, warning: AlertCircle, info: Info } as const;

/** A message in the flow of the page: the tone tints the box and colours the icon; the text stays primary. */
export function AuthAlert({ tone = "danger", title, children }: { tone?: keyof typeof ALERT_ICONS; title?: string; children: ReactNode }) {
  const Icon = ALERT_ICONS[tone];
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={`au-alert au-alert--${tone} au-msg-in`}>
      <Icon width={18} height={18} strokeWidth={2} className="au-alert__icon" aria-hidden="true" />
      <div className="au-alert__body">
        {title ? <p className="au-alert__title">{title}</p> : null}
        <div className={title ? "au-alert__text" : undefined}>{children}</div>
      </div>
    </div>
  );
}

/** A quiet line read out politely when it appears (a provider's prototype note). */
export function InfoLine({ text }: { text: string | null }) {
  return (
    <div aria-live="polite">
      {text ? (
        <p className="au-info au-msg-in">
          <Info width={16} height={16} strokeWidth={2} aria-hidden="true" />
          <span>{text}</span>
        </p>
      ) : null}
    </div>
  );
}

/** The fine print at the foot of a step: what this prototype does and doesn't do here. */
export function DemoNote({ children }: { children: ReactNode }) {
  return <p className="au-fine">{children}</p>;
}

/**
 * "Remember this device", on by default. Prototype: the choice is shown but nothing is remembered;
 * device trust and session length are not decided for PapaCambridge.
 */
export function RememberDevice({ checked, onChange, className = "" }: { checked: boolean; onChange: (value: boolean) => void; className?: string }) {
  const id = useId();
  return (
    <div className={`au-remember ${className}`}>
      <input id={id} type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} aria-describedby={`${id}-hint`} />
      <div className="au-remember__text">
        <label htmlFor={id}>Remember this device</label>
        <p id={`${id}-hint`}>Stay signed in here next time. Untick it on a shared computer.</p>
      </div>
    </div>
  );
}
