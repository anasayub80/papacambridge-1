"use client";

import { useLearner } from "@/components/learner/learner-context";
import { SAMPLE_TODAY } from "@/data/pro-sessions";
import { parseIsoDate, type IsoDate } from "@/lib/calendar-date";
import { cancelInvitation, invitationsOf, useAllCheckoutInvitations, type CheckoutInvitation } from "@/lib/guardian-invitation";
import { EMPTY_GUARDIAN_BOOK, type Actor, type GuardianBook, type StudentParty } from "@/lib/guardian-links/contract";
import { currentStatus, generateLinkCode, relationshipAction, type RelationshipAction, type RelationshipOutcome } from "@/lib/guardian-links/lifecycle";
import { loadStudentSample, type StudentSample } from "@/lib/guardian-links/sample";
import { READY_PREVIEW, saveBook, savePreview, useStoredGuardianLinks, type GuardianLinksPreview } from "@/lib/guardian-links/student-store";
import { useCallback, useEffect, useMemo, useState } from "react";

/*
 * The student's parents and guardians in the prototype (Phase 1B.12B): this account's book from
 * the tab store, with the invitations its own Student Plan checkouts made, and, in the fixture
 * environment only, the sample student's made-up starting scenario. Every change goes through the
 * shared lifecycle (lib/guardian-links/lifecycle.ts) as this student. Nothing is sent or saved
 * anywhere but this tab, and nothing here is authorization.
 */

const pad = (value: number) => String(value).padStart(2, "0");

/** Today on the prototype's clock: the fixed sample day with fixtures (as the learner's), else this device's. */
export function prototypeToday(): IsoDate {
  if (process.env.PC_FIXTURES === "1") return SAMPLE_TODAY;
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}` as IsoDate;
}

/** Now on the prototype's clock: today, at this device's time of day. */
export function prototypeNow(): string {
  const now = new Date();
  return `${prototypeToday()}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

/** A new link code. The prototype draws it in the browser; in production the server makes it. */
export function newLinkCode(): string {
  const random = typeof crypto !== "undefined" && crypto.getRandomValues ? () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32 : Math.random;
  return generateLinkCode(random);
}

/**
 * Adds the invitations this account's checkouts made (each once), and the cancellations recorded
 * with them. Invitations made before 1B.12B carry no owner and are never added.
 */
export function withCheckoutInvitations(book: GuardianBook, invitations: readonly CheckoutInvitation[], ctx: { today: IsoDate; now: string; student: StudentParty }): GuardianBook {
  let next = book;
  for (const invitation of invitations) {
    const sent = parseIsoDate(invitation.sent);
    if (!sent) continue;
    next = relationshipAction(next, { type: "checkout-invite", id: invitation.token, address: invitation.address, orderRef: invitation.ref, sent }, { ...ctx, actor: "system" }).book;
    const cancelled = invitation.cancelled ? parseIsoDate(invitation.cancelled) : null;
    const rel = next.relationships.find((item) => item.id === invitation.token);
    if (cancelled && rel && currentStatus(rel, cancelled) === "waiting") {
      next = relationshipAction(next, { type: "cancel-invitation", id: invitation.token }, { ...ctx, today: cancelled, actor: "student" }).book;
    }
  }
  return next;
}

/* ---------- A message for the next page (after accepting, declining or a page-changing action) ---------- */

let flash: { readonly owner: string; readonly text: string } | null = null;

export function setFlash(owner: string, text: string): void {
  flash = { owner, text };
}

/** The message left for this page, read once. */
export function useFlash(owner: string): [string | null, () => void] {
  const [text, setText] = useState<string | null>(() => (flash?.owner === owner ? flash.text : null));
  useEffect(() => {
    flash = null;
  }, []);
  return [text, () => setText(null)];
}

/* ---------- The sample (fixtures only) ---------- */

function useStudentSample(): { sample: StudentSample | null; waiting: boolean } {
  const [sample, setSample] = useState<StudentSample | null>(null);
  useEffect(() => {
    const loading = loadStudentSample();
    if (!loading) return;
    let live = true;
    loading.then((value) => live && setSample(value));
    return () => {
      live = false;
    };
  }, []);
  return { sample, waiting: process.env.PC_FIXTURES === "1" && !sample };
}

export interface ActResult {
  readonly ok: boolean;
  readonly outcome: RelationshipOutcome;
  /** The reviewer's "fail once": nothing changed, and the control says so. */
  readonly failed?: boolean;
}

export interface GuardianLinks {
  /** "loading" while the fixture sample loads; the shell and headings render meanwhile. */
  readonly status: "loading" | "ready";
  readonly book: GuardianBook;
  readonly today: IsoDate;
  readonly now: string;
  readonly owner: string;
  readonly student: StudentParty;
  /** The reviewer's preview: always "ready" and never failing outside the fixture environment. */
  readonly preview: GuardianLinksPreview;
  /** The sample, in the fixture environment once loaded; null everywhere else. */
  readonly sample: StudentSample | null;
  act(action: RelationshipAction, actor?: Actor): ActResult;
}

export function useGuardianLinks(): GuardianLinks {
  const { owner, account, activity } = useLearner();
  const stored = useStoredGuardianLinks();
  const all = useAllCheckoutInvitations();
  const { sample, waiting } = useStudentSample();
  const today = prototypeToday();
  const now = prototypeNow();
  const student = useMemo<StudentParty>(() => ({ key: owner, name: account.name }), [owner, account.name]);
  const own = useMemo(() => invitationsOf(all, owner), [all, owner]);
  const preview = process.env.PC_FIXTURES === "1" ? stored.preview : READY_PREVIEW;
  const saved = stored.books[owner];
  // Only the sample student starts with the sample; every other account starts with no links.
  const base = useMemo(
    () => saved ?? (sample && activity === "sample" ? sample.build(sample.defaultScenario, student) : EMPTY_GUARDIAN_BOOK),
    [saved, sample, activity, student],
  );
  const book = useMemo(() => withCheckoutInvitations(base, own, { today, now, student }), [base, own, today, now, student]);

  const act = useCallback(
    (action: RelationshipAction, actor: Actor = "student"): ActResult => {
      if (actor === "student" && preview.failNext) {
        savePreview({ failNext: false });
        return { ok: false, outcome: { kind: "refused" }, failed: true };
      }
      const result = relationshipAction(book, action, { actor, today, now, student });
      if (result.outcome.kind === "refused") return { ok: false, outcome: result.outcome };
      if (result.book !== book) saveBook(owner, result.book);
      // The student's cancellation is recorded where the guardian portal reads it (SG10).
      if (action.type === "cancel-invitation") cancelInvitation(action.id, owner, today);
      return { ok: true, outcome: result.outcome };
    },
    [book, owner, preview.failNext, student, today, now],
  );

  return { status: waiting && !saved ? "loading" : "ready", book, today, now, owner, student, preview, sample, act };
}
