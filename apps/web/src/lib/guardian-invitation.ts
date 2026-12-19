import { isDemoEmail } from "@/data/commerce";
import { createTabStore, useTabStore, type TabStore } from "./tab-store";

/*
 * The guardian invitation a student's Student Plan purchase makes (Phase 1D.3B, owner decision G25,
 * 16 Dec 2026), as a prototype: the student may type a parent's or guardian's address at checkout;
 * after a successful payment, and only then, one invitation is made for that purchase. A failed or
 * cancelled payment makes none, and the same purchase reported twice makes no second one. Two orders
 * of the same plan choice share a reference but are two purchases: each invites its own address, and
 * each confirmation shows its own (1D.7, PQA-003).
 *
 * FIXTURE AND PROTOTYPE ONLY. It is kept in this tab (sessionStorage) and never sent: no email goes
 * out, no account or link is created, and the address alone opens nothing. Its holder proves it with
 * a one-time code and accepts before they see anything about the student (the Parent / Guardian
 * portal, components/parent). The address must be an example address, like every demo address.
 *
 * Phase 1B.12B (approved 1B.12A §8, SG10): each invitation also records the owner id of the demo
 * account that paid, so that account's Parents and guardians section lists its own invitations and
 * no other account's. The token is unchanged. The student may cancel an open one: the guardian's
 * link then reads like any link that doesn't work (the portal's existing "unknown"), and nothing
 * about the student is disclosed. Invitations recorded before this carry no owner and are not listed.
 */

export interface CheckoutInvitation {
  /** Opaque, from the purchase (its reference, address and student): the same purchase always gives the same token. */
  readonly token: string;
  /** The demo order it came from (the same plan choice gives the same reference). */
  readonly ref: string;
  readonly address: string;
  /** The day the payment succeeded (the demo's sample day). */
  readonly sent: string;
  /** The student's own display name and plan, shown to the guardian only after they accept. */
  readonly student: string;
  readonly boardCode: string;
  readonly levelName: string;
  /** The paying demo account's owner id (1B.12B); absent on invitations made before it. */
  readonly owner?: string;
  /** The day the student cancelled it (1B.12B, SG10). */
  readonly cancelled?: string;
}

export const GUARDIAN_INVITES_KEY = "pc_guardian_invites_v1";

function fnv(text: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/** One purchase's token: its order reference, the address it invites and the student who paid. */
export function invitationToken(ref: string, address: string, student: string): string {
  const purchase = `${ref}|${address.trim().toLowerCase()}|${student}`;
  return `iv-${fnv(`invite:${purchase}`)}${fnv(purchase).slice(0, 2)}`;
}

/** The prototype's preview of the invitation email (the Parent / Guardian portal's own page). */
export function invitationEmailPath(token: string): string {
  return `/parent/invitation/${encodeURIComponent(token)}/email`;
}

/** The link an accepted checkout invitation makes in the sample portal. */
export function invitationLinkId(token: string): string {
  return `lk-${fnv(`link:${token}`)}`;
}

export interface PurchaseResult {
  readonly paid: boolean;
  readonly ref: string;
  readonly address: string;
  readonly day: string;
  readonly student: string;
  readonly boardCode: string;
  readonly levelName: string;
  /** The paying demo account's owner id (1B.12B). */
  readonly owner?: string;
}

/**
 * The one rule: an invitation only after a successful payment, only with an address, and only once
 * per purchase. The same student inviting the same address while an earlier invitation is waiting
 * (the same purchase reported twice included) gets that one back instead of a second. Another order,
 * even of the same plan choice, with another address makes its own (PQA-003).
 */
export function invitationsAfter(list: readonly CheckoutInvitation[], result: PurchaseResult): readonly CheckoutInvitation[] {
  const address = result.address.trim().toLowerCase();
  if (!result.paid || !address) return list;
  if (invitationFor(list, result)) return list;
  const token = invitationToken(result.ref, address, result.student);
  // A cancelled invitation is never made again under its own token (1B.12B): the student makes a code instead (SG11).
  if (list.some((item) => item.token === token)) return list;
  return [
    ...list,
    {
      token,
      ref: result.ref,
      address,
      sent: result.day,
      student: result.student,
      boardCode: result.boardCode,
      levelName: result.levelName,
      ...(result.owner ? { owner: result.owner } : {}),
    },
  ];
}

/** The invitation a purchase made, or that an earlier one made for the same address and student (a cancelled one never counts). */
export function invitationFor(list: readonly CheckoutInvitation[], result: Pick<PurchaseResult, "address" | "student">): CheckoutInvitation | null {
  const address = result.address.trim().toLowerCase();
  return address ? (list.find((item) => item.address === address && item.student === result.student && !item.cancelled) ?? null) : null;
}

/** The invitations one demo account's purchases made, cancelled ones included (1B.12B). */
export function invitationsOf(list: readonly CheckoutInvitation[], owner: string): readonly CheckoutInvitation[] {
  return owner ? list.filter((item) => item.owner === owner) : [];
}

/**
 * The student cancels one of their own open invitations (SG10). Only the account that made it can,
 * and only once; anything else changes nothing. Returns the list unchanged when refused.
 */
export function cancelledInvitations(list: readonly CheckoutInvitation[], token: string, owner: string, day: string): readonly CheckoutInvitation[] {
  const target = list.find((item) => item.token === token);
  if (!target || !owner || target.owner !== owner || target.cancelled) return list;
  return list.map((item) => (item === target ? { ...item, cancelled: day } : item));
}

/** The plan order last placed in this tab, by its reference, and the token of the invitation it made or got back. */
export interface PlacedOrder {
  readonly ref: string;
  readonly token: string;
}

/** The invitation the order a confirmation shows made: only that order's, never another of the same reference. */
export function placedInvitation(list: readonly CheckoutInvitation[], placed: PlacedOrder | null, ref: string): CheckoutInvitation | null {
  if (!placed || placed.ref !== ref) return null;
  return list.find((item) => item.token === placed.token) ?? null;
}

/**
 * What this tab keeps: the invitations demo orders made, and which one the plan order last placed
 * here made or got back (its confirmation shows that one, or none). Read from earlier tabs' list too.
 */
export interface InviteBook {
  readonly invitations: readonly CheckoutInvitation[];
  readonly placed: PlacedOrder | null;
}

const EMPTY_BOOK: InviteBook = { invitations: [], placed: null };

function parseList(value: unknown): readonly CheckoutInvitation[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is CheckoutInvitation =>
      typeof item === "object" &&
      item !== null &&
      ["token", "ref", "address", "sent", "student", "boardCode", "levelName"].every((key) => typeof (item as Record<string, unknown>)[key] === "string") &&
      ["owner", "cancelled"].every((key) => (item as Record<string, unknown>)[key] === undefined || typeof (item as Record<string, unknown>)[key] === "string") &&
      isDemoEmail((item as CheckoutInvitation).address),
  );
}

function parseBook(raw: string): InviteBook {
  if (!raw) return EMPTY_BOOK;
  try {
    const value = JSON.parse(raw) as unknown;
    // The list alone, as tabs kept it before 1D.7.
    if (Array.isArray(value)) return { invitations: parseList(value), placed: null };
    if (typeof value !== "object" || value === null) return EMPTY_BOOK;
    const { invitations, placed } = value as Record<string, unknown>;
    const order = placed as Record<string, unknown> | null | undefined;
    return {
      invitations: parseList(invitations),
      placed: order && typeof order.ref === "string" && typeof order.token === "string" ? { ref: order.ref, token: order.token } : null,
    };
  } catch {
    return EMPTY_BOOK;
  }
}

let store: TabStore<InviteBook> | null = null;

/** Made on first use, so this module has no side effects and a build that never invites drops it. */
export function guardianInviteStore(): TabStore<InviteBook> {
  store ??= createTabStore<InviteBook>(GUARDIAN_INVITES_KEY, parseBook, (value) => (value.invitations.length || value.placed ? JSON.stringify(value) : null));
  return store;
}

/**
 * The invitations the Parent / Guardian portal can open: one the student cancelled is left out, so
 * its link reads like any unknown link (SG10), the portal's existing state.
 */
export function useCheckoutInvitations(): readonly CheckoutInvitation[] {
  return openInvitations(useTabStore(guardianInviteStore(), parseBook).invitations);
}

// The last list and its open invitations, so the same stored list always gives the same array.
let lastList: readonly CheckoutInvitation[] | null = null;
let lastOpen: readonly CheckoutInvitation[] = [];

/** The invitations not cancelled, as one stable array per stored list. */
export function openInvitations(list: readonly CheckoutInvitation[]): readonly CheckoutInvitation[] {
  if (list !== lastList) {
    lastList = list;
    lastOpen = list.some((item) => item.cancelled) ? list.filter((item) => !item.cancelled) : list;
  }
  return lastOpen;
}

/** Every invitation recorded in this tab, cancelled ones included: the student's side picks its own by owner (1B.12B). */
export function useAllCheckoutInvitations(): readonly CheckoutInvitation[] {
  return useTabStore(guardianInviteStore(), parseBook).invitations;
}

/** The student's cancellation, recorded where the portal reads it (1B.12B, SG10). True if it changed anything. */
export function cancelInvitation(token: string, owner: string, day: string): boolean {
  let changed = false;
  guardianInviteStore().update((current) => {
    const invitations = cancelledInvitations(current.invitations, token, owner, day);
    changed = invitations !== current.invitations;
    return changed ? { ...current, invitations } : current;
  });
  return changed;
}

/** The invitation the order with this reference made, if it is the plan order last placed in this tab. */
export function usePlacedInvitation(ref: string): CheckoutInvitation | null {
  const book = useTabStore(guardianInviteStore(), parseBook);
  const invitation = placedInvitation(book.invitations, book.placed, ref);
  // Cancelled since (1B.12B): the confirmation no longer says it was sent.
  return invitation?.cancelled ? null : invitation;
}

/**
 * Called for every demo plan order once its payment has succeeded (never on failure): records the
 * invitation, if any, and which one this order's confirmation shows (none for an order without an address).
 */
export function recordPurchase(result: PurchaseResult): void {
  if (!result.paid) return;
  guardianInviteStore().update((current) => {
    const invitations = invitationsAfter(current.invitations, result);
    const made = invitationFor(invitations, result);
    return { invitations, placed: made ? { ref: result.ref, token: made.token } : null };
  });
}
