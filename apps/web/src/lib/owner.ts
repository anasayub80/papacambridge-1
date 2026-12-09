import { useMemo } from "react";
import { isSignedIn, useDemoAccount } from "./demo-state";

/*
 * Whose study records a tab shows (Phase 1B.3, shared since 1B.5): "guest", or a stable id for the
 * signed-in demo account that never stores its address. MCQ attempts, topic learning records,
 * saved questions, notes and cards, and course-player progress all carry it, so a guest's records
 * never appear under an account (or the other way round) unless the student adds them.
 */

export const GUEST = "guest";

/** A stable owner id for a demo account without storing its address. */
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

/** The signed-in demo account's owner id, or the guest. */
export function useStudyOwner(): { owner: string; signedIn: boolean } {
  const account = useDemoAccount();
  const signedIn = isSignedIn(account);
  return useMemo(() => ({ owner: signedIn ? ownerForEmail(account?.email) : GUEST, signedIn }), [account?.email, signedIn]);
}
