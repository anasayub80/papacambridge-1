import { isDemoEmail } from "@/data/commerce";
import { createTabStore, useTabStore, type TabStore } from "./tab-store";

/*
 * The guardian invitation a student's Student Plan purchase makes (Phase 1D.3B, owner decision G25,
 * 16 Dec 2026), as a prototype: the student may type a parent's or guardian's address at checkout;
 * after a successful payment, and only then, one invitation is made for that purchase. A failed or
 * cancelled payment makes none, and the same purchase reported twice makes no second one.
 *
 * FIXTURE AND PROTOTYPE ONLY. It is kept in this tab (sessionStorage) and never sent: no email goes
 * out, no account or link is created, and the address alone opens nothing. Its holder proves it with
 * a one-time code and accepts before they see anything about the student (the Parent / Guardian
 * portal, components/parent). The address must be an example address, like every demo address.
 */

export interface CheckoutInvitation {
  /** Opaque, from the purchase reference: the same purchase always gives the same token. */
  readonly token: string;
  /** The demo order it came from. */
  readonly ref: string;
  readonly address: string;
  /** The day the payment succeeded (the demo's sample day). */
  readonly sent: string;
  /** The student's own display name and plan, shown to the guardian only after they accept. */
  readonly student: string;
  readonly boardCode: string;
  readonly levelName: string;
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

export function invitationToken(ref: string): string {
  return `iv-${fnv(`invite:${ref}`)}${fnv(ref).slice(0, 2)}`;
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
}

/**
 * The one rule: an invitation only after a successful payment, only with an address, and only once
 * per purchase. The same student inviting the same address while an earlier invitation is waiting
 * gets that one back instead of a second.
 */
export function invitationsAfter(list: readonly CheckoutInvitation[], result: PurchaseResult): readonly CheckoutInvitation[] {
  const address = result.address.trim().toLowerCase();
  if (!result.paid || !address) return list;
  if (list.some((item) => item.ref === result.ref)) return list;
  if (list.some((item) => item.address === address && item.student === result.student)) return list;
  return [
    ...list,
    { token: invitationToken(result.ref), ref: result.ref, address, sent: result.day, student: result.student, boardCode: result.boardCode, levelName: result.levelName },
  ];
}

/** The invitation a purchase made, or that an earlier one made for the same address and student. */
export function invitationFor(list: readonly CheckoutInvitation[], ref: string, address?: string, student?: string): CheckoutInvitation | null {
  return list.find((item) => item.ref === ref) ?? (address && student ? (list.find((item) => item.address === address.trim().toLowerCase() && item.student === student) ?? null) : null);
}

function parseInvitations(raw: string): readonly CheckoutInvitation[] {
  if (!raw) return [];
  try {
    const value = JSON.parse(raw) as unknown;
    if (!Array.isArray(value)) return [];
    return value.filter(
      (item): item is CheckoutInvitation =>
        typeof item === "object" &&
        item !== null &&
        ["token", "ref", "address", "sent", "student", "boardCode", "levelName"].every((key) => typeof (item as Record<string, unknown>)[key] === "string") &&
        isDemoEmail((item as CheckoutInvitation).address),
    );
  } catch {
    return [];
  }
}

let store: TabStore<readonly CheckoutInvitation[]> | null = null;

/** Made on first use, so this module has no side effects and a build that never invites drops it. */
export function guardianInviteStore(): TabStore<readonly CheckoutInvitation[]> {
  store ??= createTabStore<readonly CheckoutInvitation[]>(GUARDIAN_INVITES_KEY, parseInvitations, (value) => (value.length ? JSON.stringify(value) : null));
  return store;
}

export function useCheckoutInvitations(): readonly CheckoutInvitation[] {
  return useTabStore(guardianInviteStore(), parseInvitations);
}

/** Called once the demo payment has succeeded (never on failure): records the invitation, if any. */
export function recordPurchase(result: PurchaseResult): void {
  guardianInviteStore().update((current) => {
    const next = invitationsAfter(current, result);
    return next === current ? current : next;
  });
}
