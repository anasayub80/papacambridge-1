import { DEMO_PASSWORD_MIN, demoEmailError } from "@/data/commerce";
import { countryByIso, nationalDigits, showNumber, toE164 } from "./phone-numbers";

/*
 * The account screens' prototype adapter (stands where an authentication service will be). Every
 * outcome is decided here, deterministically, from the values typed: nothing is sent, checked or
 * stored anywhere, no provider is contacted, and passwords and codes are never kept. A successful
 * demo sign-in only writes a demo name and an example.com address to this tab (`demoAccountStore`).
 *
 * Sign-in methods, password rules, code and link lifetimes, resend waits, "Remember this device"
 * and 2-Step Verification are not decided for PapaCambridge: the values below are labelled
 * prototype defaults, kept out of production with the rest of the demo.
 */

/** How long a demo request shows its pending state (progress bar, veil, spinner). Labelled as a demo. */
export const AUTH_PENDING_MS = 700;

/** The code every demo text message and email "contains" (none is sent; the screens say so). */
export const DEMO_CODE = "123456";
/** The demo recovery code for 2-Step Verification. */
export const DEMO_RECOVERY_CODE = "abcde-12345";
/** This address shows the wrong-password state. */
export const DEMO_WRONG_EMAIL = "wrong@example.com";
/** This address asks for 2-Step Verification after its password or code. */
export const DEMO_TWO_STEP_EMAIL = "two-step@example.com";
/** The only reset and verification link tokens the demo accepts; any other shows the expired state. */
export const DEMO_RESET_TOKEN = "demo";
export const DEMO_VERIFY_TOKEN = "demo";
/** Account settings (1B.10): this code shows the expired-code state; nothing really expires here. */
export const DEMO_EXPIRED_CODE = "000000";
/** Account settings (1B.10): this current password shows the wrong-password state. Never stored. */
export const DEMO_WRONG_PASSWORD = "wrong-password";

/** Seconds before "Send a new code" is offered again (prototype default; not decided). */
export const RESEND_SECONDS = 60;

/** Where a provider demo goes: the returning sample student, or a new student (onboarding next). */
export const DEMO_NEW_STUDENT_EMAIL = "new.student@example.com";

/* ---------- Email and password ---------- */

export { demoEmailError };

export interface PasswordRule {
  readonly id: string;
  readonly label: string;
  readonly ok: boolean;
}

/** The demo's password rules, each ticked as it's met (sample rules; the real ones are not decided). */
export function passwordRules(password: string): PasswordRule[] {
  return [
    { id: "length", label: `At least ${DEMO_PASSWORD_MIN} characters`, ok: password.length >= DEMO_PASSWORD_MIN },
    { id: "mixed", label: "A letter and a number", ok: /[a-z]/i.test(password) && /\d/.test(password) },
  ];
}

export function newPasswordProblem(password: string): string | null {
  if (!password) return "Enter a password.";
  return passwordRules(password).every((rule) => rule.ok) ? null : "Your password doesn’t meet the rules below yet.";
}

/**
 * The demo's answer to an email and password: any password works. With PC_FIXTURES=1 the reviewer
 * addresses also show a wrong password and 2-Step Verification.
 */
export function checkPassword(email: string): "ok" | "wrong" | "two-step" {
  if (process.env.PC_FIXTURES !== "1") return "ok";
  const address = email.trim().toLowerCase();
  if (address === DEMO_WRONG_EMAIL) return "wrong";
  if (address === DEMO_TWO_STEP_EMAIL) return "two-step";
  return "ok";
}

/** The demo's answer to a 6-digit code. */
export function codeProblem(code: string, source: "email" | "text" | "app"): string | null {
  if (code.length !== 6) {
    if (code) return "Enter all 6 digits.";
    return source === "email" ? "Enter the 6-digit code from the email." : source === "text" ? "Enter the 6-digit code from the text message." : "Enter the 6-digit code from your authenticator app.";
  }
  return code === DEMO_CODE ? null : "That code isn’t right. Check it and try again.";
}

/** "student@example.com" → "Student": a display name for a demo sign-in (nothing is looked up). */
export function nameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "";
  const words = local.split(/[._-]+/).filter(Boolean);
  const name = words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
  return name.slice(0, 60) || "Demo student";
}

/** "Student One" / "student@example.com" → "SO" / "S", for the account chip. */
export function initials(name: string | null, email: string): string {
  const source = (name || email).trim();
  const parts = source.split(/\s+/).filter(Boolean);
  const value = parts.length > 1 ? (parts[0]?.[0] ?? "") + (parts[parts.length - 1]?.[0] ?? "") : source.slice(0, 1);
  return value.toUpperCase();
}

/* ---------- Phone (prototype) ---------- */

/** The prototype's default country: the sample numbers are in it (a labelled default, not a market decision). */
export const DEMO_PHONE_COUNTRY = "GB";
/** Linked to the sample student. A UK drama number (07700 900000–900999 are reserved for fiction). */
export const SAMPLE_PHONE = { iso: "GB", national: "07700 900123" } as const;

/**
 * Numbers reserved for fiction, the only ones the prototype accepts, so nobody types a real number:
 * UK 07700 900000–900999 and North American 555-0100–0199.
 */
export function isFictionalNumber(iso: string, national: string): boolean {
  const digits = nationalDigits(iso, national);
  if (iso === "GB") return /^7700900\d{3}$/.test(digits);
  if (iso === "US" || iso === "CA") return /^\d{3}5550(1\d{2})$/.test(digits);
  return false;
}

export function phoneProblem(iso: string, national: string): string | null {
  if (!national.trim()) return "Enter your phone number.";
  if (!toE164(iso, national)) return "Check the number. It looks too short or too long.";
  if (!isFictionalNumber(iso, national))
    return "This prototype only accepts numbers reserved for fiction, such as 07700 900123 (United Kingdom). Please don’t use a real number.";
  return null;
}

/** The number as shown back on the code screen ("+44 7700900123"). */
export function phoneForDisplay(iso: string, national: string): string {
  const e164 = toE164(iso, national);
  return e164 ? showNumber(e164, iso) : `+${countryByIso(iso)?.dial ?? ""} ${national}`;
}

/** Whether a fictional number is "linked" to an account in the demo: only the sample student's (PC_FIXTURES=1). */
export function isSamplePhone(iso: string, national: string): boolean {
  if (process.env.PC_FIXTURES !== "1") return false;
  return iso === SAMPLE_PHONE.iso && nationalDigits(iso, national) === nationalDigits(SAMPLE_PHONE.iso, SAMPLE_PHONE.national);
}
