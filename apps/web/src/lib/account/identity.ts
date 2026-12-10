import { demoEmailError } from "@/data/commerce";
import { DEMO_NEW_STUDENT_EMAIL, DEMO_TWO_STEP_EMAIL, DEMO_WRONG_EMAIL } from "@/lib/demo-auth";
import { demoAccountStore, SAMPLE_STUDENT, type DemoAccount } from "@/lib/demo-state";
import { learnerProfilesStore, profileFor } from "@/lib/learner-state";
import { demoIdentitiesStore, resolveOwner, type DemoIdentity } from "@/lib/owner";

/*
 * Personal details (Phase 1B.10A): the demo account's display name and example address. Changes
 * stay in this tab. The account's owner id never changes with them (lib/owner.ts), so its study
 * records, sample purchases, orders and plans stay with it. Nothing is sent, no email exists and no
 * verification token is made: the demo code is the same fixed code the sign-in screens use.
 *
 * Only what the prototype already had is kept: a display name and an example address. No date of
 * birth, school, address, phone, identity or exam-candidate number is asked for (PRODUCT §4).
 */

export const NAME_MAX = 60;

/** What is wrong with a display name, or null. */
export function displayNameProblem(value: string): string | null {
  const name = value.trim();
  if (!name) return "Enter a display name.";
  if (name.length > NAME_MAX) return `Use ${NAME_MAX} characters or fewer.`;
  if (/[\u0000-\u001f<>{}]/.test(name)) return "Use letters, numbers, spaces and simple punctuation.";
  if (name.includes("@")) return "A display name can’t be an email address.";
  return null;
}

/** "Sample   Student " → "Sample Student". */
export function cleanDisplayName(value: string): string {
  return value.trim().replace(/\s+/g, " ").slice(0, NAME_MAX);
}

/** Example addresses the demo screens use for their own scenarios: never someone's new address. */
const RESERVED = [SAMPLE_STUDENT.email, DEMO_NEW_STUDENT_EMAIL, DEMO_WRONG_EMAIL, DEMO_TWO_STEP_EMAIL];

/** Addresses another demo account in this tab already uses (and the reserved demo ones). */
export function takenAddresses(current: string): string[] {
  const own = current.trim().toLowerCase();
  const used = [
    ...RESERVED,
    ...learnerProfilesStore.read().map((profile) => profile.email),
    ...demoIdentitiesStore.read().map((entry) => entry.email),
  ];
  return [...new Set(used.map((email) => email.toLowerCase()))].filter((email) => email !== own);
}

/** What is wrong with a new address, or null: example addresses only, not the current one, not taken. */
export function newEmailProblem(value: string, current: string, taken: readonly string[]): string | null {
  const base = demoEmailError(value);
  if (base) return base;
  const address = value.trim().toLowerCase();
  if (address === current.trim().toLowerCase()) return "That’s already your email address. Enter a different one.";
  if (taken.includes(address)) return "Another demo account in this tab uses that address. Choose a different example address.";
  return null;
}

/** The identity entry for this account, with one change. */
function withIdentity(identities: readonly DemoIdentity[], entry: DemoIdentity): DemoIdentity[] {
  return [entry, ...identities.filter((item) => item.id !== entry.id && item.email !== entry.email)].slice(0, 8);
}

/** Saves a new display name for the signed-in demo account (this tab only). */
export function saveDisplayName(account: DemoAccount, value: string): void {
  const name = cleanDisplayName(value);
  const identities = demoIdentitiesStore.read();
  const id = resolveOwner(account.email, identities);
  demoIdentitiesStore.write(withIdentity(identities, { id, email: account.email.toLowerCase(), name }));
  demoAccountStore.write({ ...account, name });
}

/**
 * Moves the signed-in demo account to a new example address after the demo code: its owner id,
 * display name and study preferences go with it. The old address is free again; signing in with
 * it later starts a different, empty account. Returns the owner id, which is unchanged.
 */
export function changeDemoEmail(account: DemoAccount, nextEmail: string): string {
  const address = nextEmail.trim().toLowerCase();
  const previous = account.email.toLowerCase();
  const identities = demoIdentitiesStore.read();
  const id = resolveOwner(previous, identities);
  const name = identities.find((entry) => entry.id === id)?.name;
  const profiles = learnerProfilesStore.read();
  const profile = profileFor(previous, profiles);
  demoAccountStore.write({ ...account, email: address });
  demoIdentitiesStore.write(withIdentity(identities, { id, email: address, ...(name ? { name } : {}) }));
  if (profile) {
    learnerProfilesStore.write(
      [{ ...profile, email: address }, ...profiles.filter((item) => item.email !== previous && item.email !== address)].slice(0, 8),
    );
  }
  return id;
}

/** "acct:1x9k2b" → "1X9K-2B": the synthetic id as people read it (never an address). */
export function displayAccountId(owner: string): string {
  const code = owner.replace(/^acct:/, "").toUpperCase();
  return code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}
