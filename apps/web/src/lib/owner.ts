import { useMemo } from "react";
import { isDemoEmail } from "@/data/commerce";
import { isSignedIn, SAMPLE_STUDENT, useDemoAccount } from "./demo-state";
import { createTabStore, parseList, useTabStore } from "./tab-store";

/*
 * Whose study records a tab shows (Phase 1B.3, shared since 1B.5): "guest", or a stable id for the
 * signed-in demo account that never stores its address. MCQ attempts, topic learning records,
 * saved questions, notes and cards, and course-player progress all carry it, so a guest's records
 * never appear under an account (or the other way round) unless the student adds them.
 *
 * Phase 1B.10: the id is fixed when an address is first used and then stays with the account. A
 * demo email change records the account's id against its new example address
 * (`demoIdentitiesStore`), so its records, purchases and plans follow it, and the old address, if
 * used again, starts a new account with nothing in it. Display names never affect the id.
 */

export const GUEST = "guest";

/** The id an address gets when it is first used (a hash; the address itself is never stored here). */
export function ownerForEmail(email: string | null | undefined): string {
  if (!email) return GUEST;
  let h = 2166136261;
  const value = email.trim().toLowerCase();
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `acct:${(h >>> 0).toString(36)}`;
}

/** The ready-made sample student's id: sample purchases, activity and orders belong to it. */
export const SAMPLE_OWNER = ownerForEmail(SAMPLE_STUDENT.email);

/* ---------- Demo identities: which address an account uses after a demo email change ---------- */

export interface DemoIdentity {
  readonly id: string;
  readonly email: string;
  /** The display name the student chose (restored when they sign in with this address again). */
  readonly name?: string;
}

export const DEMO_IDENTITIES_KEY = "pc_demo_identities_v1";
const MAX_IDENTITIES = 8;

function isIdentity(value: unknown): value is DemoIdentity {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    /^acct:[a-z0-9]{1,13}$/.test(item.id) &&
    typeof item.email === "string" &&
    isDemoEmail(item.email) &&
    (item.name === undefined || (typeof item.name === "string" && item.name.length <= 60))
  );
}

export function parseIdentities(raw: string): DemoIdentity[] {
  return parseList(raw, isIdentity, MAX_IDENTITIES);
}

export const demoIdentitiesStore = createTabStore<DemoIdentity[]>(DEMO_IDENTITIES_KEY, parseIdentities, (list) =>
  list.length ? JSON.stringify(list) : null,
);

/**
 * The owner id for an address: the account that moved to it, else the address's own id, unless
 * another account already holds that id (its address changed away), in which case a new id.
 */
export function resolveOwner(email: string | null | undefined, identities: readonly DemoIdentity[]): string {
  if (!email) return GUEST;
  const address = email.trim().toLowerCase();
  const moved = identities.find((entry) => entry.email === address);
  if (moved) return moved.id;
  let id = ownerForEmail(address);
  for (let n = 1; n <= MAX_IDENTITIES && identities.some((entry) => entry.id === id); n++) id = ownerForEmail(`${address}#${n}`);
  return id;
}

/** The display name chosen for an address in this tab, if any (read once, at demo sign-in). */
export function savedDisplayName(email: string): string | null {
  const address = email.trim().toLowerCase();
  return demoIdentitiesStore.read().find((entry) => entry.email === address)?.name ?? null;
}

/** The signed-in demo account's owner id, or the guest. */
export function useStudyOwner(): { owner: string; signedIn: boolean } {
  const account = useDemoAccount();
  const identities = useTabStore(demoIdentitiesStore, parseIdentities);
  const signedIn = isSignedIn(account);
  return useMemo(
    () => ({ owner: signedIn ? resolveOwner(account?.email, identities) : GUEST, signedIn }),
    [account?.email, identities, signedIn],
  );
}
