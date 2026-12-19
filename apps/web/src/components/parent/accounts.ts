import type { ChildLink, GuardianIdentity, RelationshipLabel, SampleFamily, SampleInvitation } from "@/data/parent/model";
import { addDays, compareDates, type IsoDate } from "@/lib/calendar-date";
import { INVITATION_DAYS, SIGN_IN_CODE_LIMITS } from "@/lib/guardian-links/contract";
import { invitationLinkId, type CheckoutInvitation } from "@/lib/guardian-invitation";
import { EMPTY_LINKS, normalizeAddress, type LinkState } from "./links";

/*
 * Guardian accounts and invitations in the prototype (Phase 1D.3B), as pure functions over the
 * synthetic family. Nothing is sent, verified, created or saved, and no answer here is authorization.
 *
 * Owner decisions (16 Dec 2026) it follows:
 * - a guardian signs in with a one-time code sent to their email address, never a password (the
 *   real sign-in service is not chosen yet);
 * - a verified address that already has a guardian account reuses it: never a second account;
 * - a student's Student Plan purchase with a guardian address makes one invitation, only after a
 *   successful payment (lib/guardian-invitation.ts holds that rule);
 * - an address alone shows nothing: its holder proves it with a code, then accepts, before any
 *   information about the student appears.
 */

/**
 * Sign-in code limits are not decided (G14): reversible prototype defaults, labelled where they show.
 * They and the invitation lifetime come from the relationship contract both sides share (Phase
 * 1B.12B), re-exported here unchanged.
 */
export const CODE_LIMITS = SIGN_IN_CODE_LIMITS;

/** An invitation stays open this long after it is sent (prototype default, G14). */
export { INVITATION_DAYS };

export function invitationOpenUntil(sent: IsoDate): IsoDate {
  return addDays(sent, INVITATION_DAYS);
}

export function signInCodeProblem(value: string): string | null {
  const code = value.replace(/\s/g, "");
  if (!code) return "Enter the 6-digit code from the email.";
  if (!/^\d{6}$/.test(code)) return "The code has 6 digits.";
  return null;
}

/** "123456" works, "111111" has run out of time, anything else is wrong (samples only). */
export function checkSignInCode(code: string, family: SampleFamily): "ok" | "expired" | "wrong" {
  const value = code.replace(/\s/g, "");
  if (value === family.signInCodes.works) return "ok";
  if (value === family.signInCodes.expired) return "expired";
  return "wrong";
}

export function nameProblem(value: string): string | null {
  const name = value.trim();
  if (!name) return "Enter the name you’d like to be called.";
  if (name.length > 60) return "Use 60 characters or fewer.";
  return null;
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? `${parts[0]![0]}${parts[parts.length - 1]![0]}` : (parts[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

/** The sample accounts: the sample guardian, plus any made in this tab. One per address. */
export function findAccount(accounts: readonly GuardianIdentity[], address: string): GuardianIdentity | null {
  const wanted = normalizeAddress(address);
  return accounts.find((account) => normalizeAddress(account.address) === wanted) ?? null;
}

/** Makes an account for a verified address, or returns the one it already has (never a duplicate). */
export function ensureAccount(accounts: readonly GuardianIdentity[], address: string, name: string): { account: GuardianIdentity; accounts: readonly GuardianIdentity[]; created: boolean } {
  const existing = findAccount(accounts, address);
  if (existing) return { account: existing, accounts, created: false };
  const account: GuardianIdentity = { name: name.trim(), initials: initialsOf(name), address: normalizeAddress(address) };
  return { account, accounts: [...accounts, account], created: true };
}

/**
 * Each account's key on the sample server, by the address it signs in with now (1D.7, PQA-001). A key
 * stands in for an account id: made once and never given to another account. It moves with the
 * account when its email changes, so an address an account gave up opens a new account with nothing
 * in it, at its first sign-in and every one after.
 */
export type AccountKeys = Readonly<Record<string, string>>;

/** The sample guardian's key is the address their sample purchases were made with. */
export function sampleAccountKeys(family: SampleFamily): AccountKeys {
  return { [normalizeAddress(family.guardian.address)]: family.guardian.address };
}

/** The key of the account that signs in with this address, or a new key no account has had. */
export function accountKey(keys: AccountKeys, address: string): { key: string; keys: AccountKeys } {
  const at = normalizeAddress(address);
  const known = keys[at];
  if (known) return { key: known, keys };
  const used = new Set(Object.values(keys));
  let next = used.size + 1;
  while (used.has(`ga-${next}`)) next += 1;
  return { key: `ga-${next}`, keys: { ...keys, [at]: `ga-${next}` } };
}

/** After an email change: the account's key moves to its new address, and the old address leads to no account. */
export function moveAccountKey(keys: AccountKeys, from: string, to: string): AccountKeys {
  const key = keys[normalizeAddress(from)];
  if (!key) return keys;
  const rest = Object.fromEntries(Object.entries(keys).filter(([at]) => at !== normalizeAddress(from)));
  return { ...rest, [normalizeAddress(to)]: key };
}

/**
 * The links an account starts with in the sample, by its key: the sample guardian has their sample
 * children (the "two children" state); any other account has none until a link is made.
 */
export function accountLinks(family: SampleFamily, key: string): LinkState {
  if (key !== family.guardian.address) return EMPTY_LINKS;
  const [first, second] = family.children;
  return { ...EMPTY_LINKS, linked: [first!, second!], history: family.history };
}

export type InvitationStatus = "open" | "expired" | "used" | "declined" | "unknown";

/** A checkout invitation made in this tab (lib/guardian-invitation.ts), as the portal sees it. */
function fromCheckout(item: CheckoutInvitation): SampleInvitation {
  return { token: item.token, linkId: invitationLinkId(item.token), address: item.address, sent: item.sent as IsoDate, label: "Parent", state: "open" };
}

/** What an invitation link opens, as the sample server sees it now. Unknown and malformed tokens read the same. */
export function invitationStatus(
  family: SampleFamily,
  token: string,
  closed: Readonly<Record<string, "used" | "declined">>,
  checkout: readonly CheckoutInvitation[] = [],
): { status: InvitationStatus; invitation: SampleInvitation | null } {
  const made = checkout.find((item) => item.token === token);
  const invitation = family.invitations.find((item) => item.token === token) ?? (made ? fromCheckout(made) : null);
  if (!invitation) return { status: "unknown", invitation: null };
  if (closed[token]) return { status: closed[token]!, invitation };
  if (invitation.state !== "open" || compareDates(invitationOpenUntil(invitation.sent), family.asOf) < 0) return { status: invitation.state === "open" ? "expired" : invitation.state, invitation };
  return { status: "open", invitation };
}

/**
 * The student an invitation links. Their name is shown only after the address is proved; their
 * board, level and records only after the guardian accepts. A checkout invitation's student is the
 * demo student who paid, with no study record yet.
 */
export function invitationChild(family: SampleFamily, invitation: SampleInvitation, checkout: readonly CheckoutInvitation[] = []): ChildLink | null {
  const sample = family.children.find((child) => child.id === invitation.linkId);
  if (sample) return sample;
  const made = checkout.find((item) => item.token === invitation.token);
  if (!made) return null;
  const name = made.student.trim().split(/\s+/)[0] || "Your child";
  return { id: invitation.linkId, name, board: made.boardCode, level: made.levelName, subjects: [], label: invitation.label, linkedSince: invitation.sent };
}

/**
 * Accepting an invitation, after the address was proved with a code: the student's side was their
 * purchase with this address; the guardian's acceptance completes the link (both people act). An
 * account already linked to the student keeps its one link.
 */
export function acceptInvitation(links: LinkState, family: SampleFamily, invitation: SampleInvitation, label: RelationshipLabel, child: ChildLink): { links: LinkState; outcome: "linked" | "already-linked" } {
  if (links.linked.some((item) => item.id === child.id)) return { links, outcome: "already-linked" };
  return {
    links: {
      ...links,
      linked: [...links.linked, { ...child, label, linkedSince: family.asOf }],
      ended: links.ended.filter((item) => item.id !== child.id),
      history: {
        ...links.history,
        [child.id]: [
          { day: invitation.sent, kind: "checkout" },
          { day: family.asOf, kind: "verified" },
        ],
      },
    },
    outcome: "linked",
  };
}
