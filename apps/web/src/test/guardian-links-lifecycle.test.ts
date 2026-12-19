import { CODE_LIMITS, INVITATION_DAYS as PARENT_INVITATION_DAYS, invitationOpenUntil as parentInvitationOpenUntil, invitationStatus } from "@/components/parent/accounts";
import { applyLinkAction, CODE_LENGTH, EMPTY_LINKS, formatCode, normalizeCode, PROTOTYPE_LIMITS as PARENT_LIMITS, requestOpenUntil as parentRequestOpenUntil } from "@/components/parent/links";
import { ALL_CATEGORIES, SHARE_CATEGORIES } from "@/components/parent/sharing";
import { STUDENT_SAMPLE } from "@/data/guardian-links/student-sample";
import { SAMPLE_FAMILY } from "@/data/parent/sample-family";
import { isoDate, type IsoDate } from "@/lib/calendar-date";
import { cancelledInvitations, invitationLinkId, invitationsAfter, invitationsOf, invitationToken, openInvitations, type CheckoutInvitation } from "@/lib/guardian-invitation";
import {
  EMPTY_GUARDIAN_BOOK,
  INVITATION_DAYS,
  LINK_CODE_LENGTH,
  PROTOTYPE_LIMITS,
  SHARE_CATEGORY_ORDER,
  SIGN_IN_CODE_LIMITS,
  type Actor,
  type GuardianBook,
  type GuardianParty,
  type LinkCodeState,
  type RelationshipKind,
  type RelationshipStatus,
  type ShareCategory,
  type StudentParty,
} from "@/lib/guardian-links/contract";
import {
  activeCode,
  addHours,
  closedOn,
  currentCodeState,
  formatLinkCode,
  generateLinkCode,
  guardianKeyFor,
  guardianSees,
  isAllowed,
  isLinkCode,
  linkIdFor,
  normalizeLinkCode,
  PERMISSIONS,
  relationshipAction,
  studentGroup,
  studentSees,
  type RelationshipAction,
  type RelationshipActionType,
} from "@/lib/guardian-links/lifecycle";
import { GUARDIAN_LINKS_KEY, parseBook, parseRelationship, parseStoredLinks } from "@/lib/guardian-links/student-store";
import { describe, expect, it } from "vitest";

/*
 * The shared relationship lifecycle (Phase 1B.12B, approved 1B.12A §9.2): the permission table, each
 * journey's rules on both sides' projections, the student's store reading only its own account's
 * whole records, the synthetic sample, and the guardian portal kept in step with the same contract.
 */

const STUDENT: StudentParty = { key: "ow-student-a", name: "Alex Student" };
const OTHER: StudentParty = { key: "ow-student-b", name: "Blair Student" };
const DAY = isoDate("2026-12-08");
const NOW = "2026-12-08T10:00";

const person = (name: string, address: string): GuardianParty => ({ key: guardianKeyFor(address), name, address });
const SAM = person("Sam Morgan", "sam.morgan@example.com");
const KIM = person("Kim Lee", "kim.lee@example.com");
const JO = person("Jo Park", "jo.park@example.com");

function ctx(actor: Actor, today: IsoDate = DAY, now = `${today}T10:00`, student = STUDENT) {
  return { actor, today, now, student };
}

function run(book: GuardianBook, steps: readonly [RelationshipAction, Actor, IsoDate?, string?][]): GuardianBook {
  return steps.reduce((current, [action, actor, today = DAY, now]) => {
    const result = relationshipAction(current, action, ctx(actor, today, now ?? `${today}T10:00`));
    if (result.outcome.kind === "refused" || result.outcome.kind === "code-failed") throw new Error(`step refused: ${action.type}`);
    return result.book;
  }, book);
}

/** One of each: a waiting request, a link (from an accepted request), an open invitation and a valid code. */
function everyKind(): GuardianBook {
  return run(EMPTY_GUARDIAN_BOOK, [
    [{ type: "request", id: "rq-aaaa01", guardian: SAM, label: "Parent" }, "guardian"],
    [{ type: "request", id: "rq-bbbb02", guardian: KIM, label: "Guardian" }, "guardian"],
    [{ type: "accept", id: "rq-bbbb02", sharing: SHARE_CATEGORY_ORDER }, "student"],
    [{ type: "checkout-invite", id: "iv-0a1b2c3d4e", address: "Jo.Park@Example.com", orderRef: "DEMO-1", sent: DAY }, "system"],
    [{ type: "make-code", code: "K7QM4TRX", made: NOW, sharing: SHARE_CATEGORY_ORDER }, "student"],
  ]);
}

const KIM_LINK = linkIdFor("rq-bbbb02");

describe("the permission table (1B.12A §9.2)", () => {
  // Written out again from the approved table, apart from the code, so a change to either shows here.
  const APPROVED: Readonly<Record<RelationshipActionType, { actors: Actor[]; on: string[]; from: string[] }>> = {
    request: { actors: ["guardian"], on: ["new"], from: [] },
    "cancel-request": { actors: ["guardian"], on: ["request"], from: ["waiting"] },
    accept: { actors: ["student"], on: ["request"], from: ["waiting"] },
    decline: { actors: ["student"], on: ["request"], from: ["waiting"] },
    expire: { actors: ["system"], on: ["request", "invitation"], from: ["waiting"] },
    "make-code": { actors: ["student"], on: ["code"], from: [] },
    "cancel-code": { actors: ["student"], on: ["code"], from: ["valid"] },
    "expire-code": { actors: ["system"], on: ["code"], from: ["valid"] },
    "enter-code": { actors: ["guardian"], on: ["code"], from: ["valid"] },
    "checkout-invite": { actors: ["system"], on: ["new"], from: [] },
    "cancel-invitation": { actors: ["student"], on: ["invitation"], from: ["waiting"] },
    "accept-invitation": { actors: ["guardian"], on: ["invitation"], from: ["waiting"] },
    "decline-invitation": { actors: ["guardian"], on: ["invitation"], from: ["waiting"] },
    "set-sharing": { actors: ["student"], on: ["link"], from: ["linked"] },
    end: { actors: ["student", "guardian"], on: ["link"], from: ["linked"] },
  };
  const ACTORS: Actor[] = ["student", "guardian", "system"];
  const TARGETS: ("new" | RelationshipKind | "code")[] = ["new", "request", "invitation", "link", "code"];
  const STATES: (RelationshipStatus | LinkCodeState | undefined)[] = [undefined, "waiting", "accepted", "declined", "expired", "cancelled", "linked", "ended", "valid", "used"];

  it("matches the approved table for every action, actor, record and state, and refuses everything else", () => {
    expect(Object.keys(PERMISSIONS).sort()).toEqual(Object.keys(APPROVED).sort());
    let allowed = 0;
    let checked = 0;
    for (const type of Object.keys(APPROVED) as RelationshipActionType[]) {
      const rule = APPROVED[type];
      for (const actor of ACTORS) {
        for (const on of TARGETS) {
          for (const state of STATES) {
            const expected = rule.actors.includes(actor) && rule.on.includes(on) && (rule.from.length === 0 ? state === undefined : state !== undefined && rule.from.includes(state));
            expect(isAllowed(type, actor, on, state), `${type} by ${actor} on ${on} (${state ?? "new"})`).toBe(expected);
            checked += 1;
            if (expected) allowed += 1;
          }
        }
      }
    }
    expect(checked).toBe(15 * 3 * 5 * 10);
    expect(allowed).toBe(17);
  });

  it("gives sharing to the student alone, and answers to the other party only", () => {
    for (const actor of ["guardian", "system"] as const) {
      expect(isAllowed("set-sharing", actor, "link", "linked")).toBe(false);
      expect(isAllowed("accept", actor, "request", "waiting")).toBe(false);
      expect(isAllowed("make-code", actor, "code")).toBe(false);
      expect(isAllowed("cancel-invitation", actor, "invitation", "waiting")).toBe(false);
    }
    for (const actor of ["student", "system"] as const) {
      expect(isAllowed("request", actor, "new")).toBe(false);
      expect(isAllowed("enter-code", actor, "code", "valid")).toBe(false);
      expect(isAllowed("accept-invitation", actor, "invitation", "waiting")).toBe(false);
    }
  });

  it("returns the same book, unchanged, for every action by an actor the table doesn't allow", () => {
    const book = everyKind();
    const before = JSON.stringify(book);
    const actions: RelationshipAction[] = [
      { type: "request", id: "rq-cccc03", guardian: JO, label: "Parent" },
      { type: "cancel-request", id: "rq-aaaa01" },
      { type: "accept", id: "rq-aaaa01", sharing: SHARE_CATEGORY_ORDER },
      { type: "decline", id: "rq-aaaa01" },
      { type: "expire", id: "rq-aaaa01" },
      { type: "make-code", code: "P2WN8HJE", made: NOW, sharing: [] },
      { type: "cancel-code" },
      { type: "expire-code" },
      { type: "checkout-invite", id: "iv-9f8e7d6c5b", address: "x.y@example.com", orderRef: "DEMO-2", sent: DAY },
      { type: "cancel-invitation", id: "iv-0a1b2c3d4e" },
      { type: "accept-invitation", id: "iv-0a1b2c3d4e", guardian: JO, label: "Parent" },
      { type: "decline-invitation", id: "iv-0a1b2c3d4e" },
      { type: "set-sharing", id: KIM_LINK, sharing: ["practice"] },
      { type: "end", id: KIM_LINK },
    ];
    for (const action of actions) {
      for (const actor of (["student", "guardian", "system"] as const).filter((who) => !PERMISSIONS[action.type].actors.includes(who))) {
        const result = relationshipAction(book, action, ctx(actor));
        expect(result.outcome.kind, `${action.type} by ${actor}`).toBe("refused");
        expect(result.book).toBe(book);
      }
    }
    // A code entered by anyone but a guardian is refused too.
    for (const actor of ["student", "system"] as const) {
      expect(relationshipAction(book, { type: "enter-code", code: "K7QM4TRX", guardian: JO, label: "Parent" }, ctx(actor)).book).toBe(book);
    }
    expect(JSON.stringify(book)).toBe(before);
  });

  it("refuses an action on a record in the wrong state, or a record that isn't there", () => {
    const book = everyKind();
    const refused: [RelationshipAction, Actor][] = [
      [{ type: "accept", id: "rq-missing", sharing: [] }, "student"],
      [{ type: "accept", id: KIM_LINK, sharing: [] }, "student"],
      [{ type: "accept", id: "rq-bbbb02", sharing: [] }, "student"],
      [{ type: "decline", id: "iv-0a1b2c3d4e" }, "student"],
      [{ type: "cancel-invitation", id: "rq-aaaa01" }, "student"],
      [{ type: "set-sharing", id: "rq-aaaa01", sharing: [] }, "student"],
      [{ type: "end", id: "rq-aaaa01" }, "student"],
      [{ type: "end", id: "iv-0a1b2c3d4e" }, "guardian"],
      [{ type: "expire", id: KIM_LINK }, "system"],
      [{ type: "request", id: "not-a-request-id", guardian: JO, label: "Parent" }, "guardian"],
      [{ type: "request", id: "rq-aaaa01", guardian: JO, label: "Parent" }, "guardian"],
      [{ type: "make-code", code: "K7QM4TRO", made: NOW, sharing: [] }, "student"],
      [{ type: "make-code", code: "K7QM4TRX", made: NOW, sharing: [] }, "student"],
      [{ type: "make-code", code: "P2WN8HJE", made: "8 Dec 2026", sharing: [] }, "student"],
    ];
    for (const [action, actor] of refused) {
      const result = relationshipAction(book, action, ctx(actor));
      expect(result.outcome.kind, `${action.type} ${"id" in action ? action.id : ""}`).toBe("refused");
      expect(result.book).toBe(book);
    }
  });
});

describe("requests (J1–J5, J15)", () => {
  it("links only this student and this guardian, with the categories the student kept, in their one order", () => {
    const book = run(EMPTY_GUARDIAN_BOOK, [[{ type: "request", id: "rq-aaaa01", guardian: SAM, label: "Parent" }, "guardian"]]);
    const request = book.relationships[0]!;
    expect(request).toMatchObject({ kind: "request", status: "waiting", openUntil: "2026-12-22", student: STUDENT, sharing: [] });
    expect(studentSees(request, DAY)).toBe("waiting");
    expect(studentGroup("waiting")).toBe("waiting");
    expect(guardianSees(request, DAY)).toBe("request-sent");

    const result = relationshipAction(book, { type: "accept", id: "rq-aaaa01", sharing: ["days", "practice", "results"] }, ctx("student", isoDate("2026-12-09")));
    expect(result.outcome).toEqual({ kind: "linked", linkId: linkIdFor("rq-aaaa01") });
    const link = result.book.relationships.find((item) => item.kind === "link")!;
    expect(link).toMatchObject({ id: linkIdFor("rq-aaaa01"), origin: "guardian-request", status: "linked", label: "Parent", guardian: SAM, student: STUDENT, sent: "2026-12-09" });
    expect(link.sharing).toEqual(["practice", "results", "days"]);
    expect(link.events).toEqual([
      { day: DAY, kind: "requested" },
      { day: "2026-12-09", kind: "accepted" },
    ]);
    const answered = result.book.relationships.find((item) => item.id === "rq-aaaa01")!;
    expect(studentSees(answered, DAY)).toBe("answered");
    expect(studentGroup("answered")).toBeNull();
    expect(guardianSees(answered, DAY)).toBe("linked");
    expect(guardianSees(link, DAY)).toBe("linked");
  });

  it("can link with none of the five: only what is always shared", () => {
    const book = run(EMPTY_GUARDIAN_BOOK, [
      [{ type: "request", id: "rq-aaaa01", guardian: SAM, label: "Parent" }, "guardian"],
      [{ type: "accept", id: "rq-aaaa01", sharing: [] }, "student"],
    ]);
    expect(book.relationships.find((item) => item.kind === "link")!.sharing).toEqual([]);
  });

  it("never adds a category that isn't one of the five", () => {
    const book = run(EMPTY_GUARDIAN_BOOK, [
      [{ type: "request", id: "rq-aaaa01", guardian: SAM, label: "Parent" }, "guardian"],
      [{ type: "accept", id: "rq-aaaa01", sharing: ["practice", "answers" as ShareCategory, "practice"] }, "student"],
    ]);
    expect(book.relationships.find((item) => item.kind === "link")!.sharing).toEqual(["practice"]);
  });

  it("reads a declined and a lapsed request as one 'not accepted' to the guardian, and names each to the student", () => {
    const declined = run(EMPTY_GUARDIAN_BOOK, [
      [{ type: "request", id: "rq-aaaa01", guardian: SAM, label: "Parent" }, "guardian"],
      [{ type: "decline", id: "rq-aaaa01" }, "student"],
    ]).relationships[0]!;
    expect(studentSees(declined, DAY)).toBe("declined");
    expect(guardianSees(declined, DAY)).toBe("not-accepted");

    const sent = run(EMPTY_GUARDIAN_BOOK, [[{ type: "request", id: "rq-aaaa01", guardian: SAM, label: "Parent" }, "guardian", isoDate("2026-12-01")]]);
    const request = sent.relationships[0]!;
    // Open until 15 Dec, that day included (prototype default, 14 days).
    expect(request.openUntil).toBe("2026-12-15");
    expect(studentSees(request, isoDate("2026-12-15"))).toBe("waiting");
    expect(studentSees(request, isoDate("2026-12-16"))).toBe("expired");
    expect(guardianSees(request, isoDate("2026-12-16"))).toBe("not-accepted");
    expect(closedOn(request, isoDate("2026-12-20"))).toBe("2026-12-16");
    // Once it has lapsed it can't be accepted, even though nobody recorded the expiry.
    const late = relationshipAction(sent, { type: "accept", id: "rq-aaaa01", sharing: [] }, ctx("student", isoDate("2026-12-16")));
    expect(late.outcome.kind).toBe("refused");
    expect(late.book).toBe(sent);
  });

  it("removes a request the guardian withdrew from the student's section (J4)", () => {
    const book = run(EMPTY_GUARDIAN_BOOK, [
      [{ type: "request", id: "rq-aaaa01", guardian: SAM, label: "Parent" }, "guardian"],
      [{ type: "cancel-request", id: "rq-aaaa01" }, "guardian"],
    ]);
    const state = studentSees(book.relationships[0]!, DAY);
    expect(state).toBe("withdrawn");
    expect(studentGroup(state)).toBeNull();
    expect(guardianSees(book.relationships[0]!, DAY)).toBe("none");
  });

  it("tells a repeated or already-linked guardian 'sent' and adds nothing (J15)", () => {
    const waiting = run(EMPTY_GUARDIAN_BOOK, [[{ type: "request", id: "rq-aaaa01", guardian: SAM, label: "Parent" }, "guardian"]]);
    const again = relationshipAction(waiting, { type: "request", id: "rq-aaaa02", guardian: { ...SAM, address: "SAM.MORGAN@example.com" }, label: "Parent" }, ctx("guardian"));
    expect(again.outcome).toEqual({ kind: "sent" });
    expect(again.book).toBe(waiting);

    const linked = run(waiting, [[{ type: "accept", id: "rq-aaaa01", sharing: SHARE_CATEGORY_ORDER }, "student"]]);
    const afterLink = relationshipAction(linked, { type: "request", id: "rq-aaaa03", guardian: SAM, label: "Parent" }, ctx("guardian"));
    expect(afterLink.outcome).toEqual({ kind: "sent" });
    expect(afterLink.book).toBe(linked);
  });

  it("keeps a guardian's one link when a second way in is accepted (SG16)", () => {
    const book = run(EMPTY_GUARDIAN_BOOK, [
      [{ type: "make-code", code: "K7QM4TRX", made: NOW, sharing: ["practice"] }, "student"],
      [{ type: "request", id: "rq-aaaa01", guardian: SAM, label: "Parent" }, "guardian"],
      [{ type: "enter-code", code: "K7QM4TRX", guardian: SAM, label: "Parent" }, "guardian"],
    ]);
    const link = book.relationships.find((item) => item.kind === "link")!;
    const result = relationshipAction(book, { type: "accept", id: "rq-aaaa01", sharing: SHARE_CATEGORY_ORDER }, ctx("student"));
    expect(result.outcome).toEqual({ kind: "already-linked", linkId: link.id });
    expect(result.book.relationships.filter((item) => item.kind === "link")).toHaveLength(1);
    // The existing link keeps what the student chose with the code.
    expect(result.book.relationships.find((item) => item.kind === "link")!.sharing).toEqual(["practice"]);
  });
});

describe("one-time codes (J6, J11–J13, PD1–PD2)", () => {
  it("works once, for 24 hours, with the categories chosen before anyone enters it", () => {
    const book = run(EMPTY_GUARDIAN_BOOK, [[{ type: "make-code", code: "K7QM4TRX", made: "2026-12-08T09:15", sharing: ["completion", "practice"] }, "student"]]);
    const code = book.codes[0]!;
    expect(code).toMatchObject({ until: "2026-12-09T09:15", state: "valid", sharing: ["practice", "completion"], usedBy: null });
    expect(currentCodeState(code, "2026-12-09T09:14")).toBe("valid");
    expect(currentCodeState(code, "2026-12-09T09:15")).toBe("expired");

    // Entered as typed by a person: lower case and a dash.
    const entered = relationshipAction(book, { type: "enter-code", code: "k7qm-4trx", guardian: SAM, label: "Guardian" }, ctx("guardian", DAY, "2026-12-08T11:00"));
    expect(entered.outcome.kind).toBe("linked");
    const link = entered.book.relationships[0]!;
    expect(link).toMatchObject({ kind: "link", origin: "student-code", label: "Guardian", guardian: SAM, sharing: ["practice", "completion"], events: [{ day: DAY, kind: "code" }] });
    expect(entered.book.codes[0]).toMatchObject({ state: "used", usedBy: { linkId: link.id, name: "Sam Morgan" }, closed: DAY });

    // Used: the same neutral answer for anyone, and the student's book doesn't change (SG20).
    const reused = relationshipAction(entered.book, { type: "enter-code", code: "K7QM4TRX", guardian: KIM, label: "Parent" }, ctx("guardian", DAY, "2026-12-08T11:05"));
    expect(reused.outcome).toEqual({ kind: "code-failed" });
    expect(reused.book).toBe(entered.book);
  });

  it("answers a wrong, expired or cancelled code the same way, and changes nothing", () => {
    const book = run(EMPTY_GUARDIAN_BOOK, [[{ type: "make-code", code: "K7QM4TRX", made: "2026-12-08T09:15", sharing: SHARE_CATEGORY_ORDER }, "student"]]);
    const wrong = relationshipAction(book, { type: "enter-code", code: "P2WN8HJE", guardian: SAM, label: "Parent" }, ctx("guardian"));
    const expired = relationshipAction(book, { type: "enter-code", code: "K7QM4TRX", guardian: SAM, label: "Parent" }, ctx("guardian", isoDate("2026-12-09"), "2026-12-09T09:15"));
    const cancelled = run(book, [[{ type: "cancel-code" }, "student"]]);
    const afterCancel = relationshipAction(cancelled, { type: "enter-code", code: "K7QM4TRX", guardian: SAM, label: "Parent" }, ctx("guardian"));
    for (const [result, original] of [
      [wrong, book],
      [expired, book],
      [afterCancel, cancelled],
    ] as const) {
      expect(result.outcome).toEqual({ kind: "code-failed" });
      expect(result.book).toBe(original);
    }
    expect(cancelled.codes[0]!.state).toBe("cancelled");
    expect(activeCode(cancelled, NOW)).toBeNull();
  });

  it("keeps one code at a time: a new code stops the one that worked (PD2)", () => {
    const book = run(EMPTY_GUARDIAN_BOOK, [
      [{ type: "make-code", code: "K7QM4TRX", made: "2026-12-08T09:15", sharing: SHARE_CATEGORY_ORDER }, "student"],
      [{ type: "make-code", code: "P2WN8HJE", made: "2026-12-08T09:20", sharing: ["days"] }, "student", DAY, "2026-12-08T09:20"],
    ]);
    expect(book.codes.map((code) => [code.code, code.state])).toEqual([
      ["K7QM4TRX", "cancelled"],
      ["P2WN8HJE", "valid"],
    ]);
    expect(activeCode(book, "2026-12-08T09:30")!.code).toBe("P2WN8HJE");
    expect(relationshipAction(book, { type: "enter-code", code: "K7QM4TRX", guardian: SAM, label: "Parent" }, ctx("guardian")).outcome.kind).toBe("code-failed");
  });

  it("spends a code an already-linked guardian enters, and adds no second link (J15, SG16)", () => {
    const book = run(EMPTY_GUARDIAN_BOOK, [
      [{ type: "request", id: "rq-aaaa01", guardian: SAM, label: "Parent" }, "guardian"],
      [{ type: "accept", id: "rq-aaaa01", sharing: ["practice"] }, "student"],
      [{ type: "make-code", code: "K7QM4TRX", made: NOW, sharing: SHARE_CATEGORY_ORDER }, "student"],
    ]);
    const result = relationshipAction(book, { type: "enter-code", code: "K7QM4TRX", guardian: SAM, label: "Parent" }, ctx("guardian"));
    expect(result.outcome).toEqual({ kind: "already-linked", linkId: linkIdFor("rq-aaaa01") });
    expect(result.book.relationships.filter((item) => item.kind === "link")).toHaveLength(1);
    expect(result.book.relationships.find((item) => item.kind === "link")!.sharing).toEqual(["practice"]);
    expect(result.book.codes[0]!.state).toBe("used");
  });

  it("makes codes from the unambiguous letters and digits, and formats them as both portals show them", () => {
    let seed = 0;
    const code = generateLinkCode(() => ((seed = (seed * 9301 + 49297) % 233280) / 233280));
    expect(isLinkCode(code)).toBe(true);
    expect(code).toHaveLength(LINK_CODE_LENGTH);
    expect(code).not.toMatch(/[01IOL]/);
    expect(normalizeLinkCode(" k7qm-4trx ")).toBe("K7QM4TRX");
    expect(formatLinkCode("K7QM4TRX")).toBe("K7QM-4TRX");
    expect(addHours("2026-12-31T23:30", 24)).toBe("2027-01-01T23:30");
  });
});

describe("checkout invitations (J7–J10, SG9–SG11)", () => {
  const invited = () => run(EMPTY_GUARDIAN_BOOK, [[{ type: "checkout-invite", id: "iv-0a1b2c3d4e", address: " Jo.Park@Example.com ", orderRef: "DEMO-1", sent: DAY }, "system"]]);

  it("adds each purchase's invitation once, open for 14 days (prototype default)", () => {
    const book = invited();
    const invitation = book.relationships[0]!;
    expect(invitation).toMatchObject({ kind: "invitation", status: "waiting", origin: "checkout-invitation", orderRef: "DEMO-1", openUntil: "2026-12-22", guardian: { name: null, address: "jo.park@example.com" } });
    expect(studentSees(invitation, DAY)).toBe("open");
    expect(studentGroup("open")).toBe("started");
    expect(guardianSees(invitation, DAY)).toBe("invitation-open");
    const again = relationshipAction(book, { type: "checkout-invite", id: "iv-0a1b2c3d4e", address: "jo.park@example.com", orderRef: "DEMO-1", sent: DAY }, ctx("system"));
    expect(again.book).toBe(book);
  });

  it("links with every category when the guardian accepts, until the student narrows it (G21's default)", () => {
    const book = run(invited(), [[{ type: "accept-invitation", id: "iv-0a1b2c3d4e", guardian: JO, label: "Guardian" }, "guardian", isoDate("2026-12-10")]]);
    const link = book.relationships.find((item) => item.kind === "link")!;
    expect(link).toMatchObject({ id: linkIdFor("iv-0a1b2c3d4e"), origin: "checkout-invitation", label: "Guardian", guardian: JO, sharing: SHARE_CATEGORY_ORDER });
    expect(link.events.map((event) => event.kind)).toEqual(["checkout", "verified"]);
    // The same link id the guardian portal gives an accepted checkout invitation.
    expect(link.id).toBe(invitationLinkId("iv-0a1b2c3d4e"));
    expect(studentSees(book.relationships[0]!, DAY)).toBe("answered");
  });

  it("reads declined and lapsed invitations as one 'not accepted' to the student (SG9), and keeps the guardian's own states", () => {
    const declined = run(invited(), [[{ type: "decline-invitation", id: "iv-0a1b2c3d4e" }, "guardian"]]).relationships[0]!;
    const lapsed = invited().relationships[0]!;
    expect(studentSees(declined, DAY)).toBe("not-accepted");
    expect(studentSees(lapsed, isoDate("2026-12-23"))).toBe("not-accepted");
    expect(guardianSees(declined, DAY)).toBe("invitation-declined");
    expect(guardianSees(lapsed, isoDate("2026-12-23"))).toBe("invitation-expired");
  });

  it("lets the student cancel an open invitation, which then reads like any link that doesn't work (SG10)", () => {
    const book = run(invited(), [[{ type: "cancel-invitation", id: "iv-0a1b2c3d4e" }, "student"]]);
    const invitation = book.relationships[0]!;
    expect(studentSees(invitation, DAY)).toBe("cancelled");
    expect(studentGroup("cancelled")).toBe("ended");
    expect(guardianSees(invitation, DAY)).toBe("invitation-unknown");
    const late = relationshipAction(book, { type: "accept-invitation", id: "iv-0a1b2c3d4e", guardian: JO, label: "Parent" }, ctx("guardian"));
    expect(late.outcome.kind).toBe("refused");
    expect(relationshipAction(book, { type: "cancel-invitation", id: "iv-0a1b2c3d4e" }, ctx("student")).book).toBe(book);
  });
});

describe("links: several guardians, sharing and ending", () => {
  const two = () =>
    run(EMPTY_GUARDIAN_BOOK, [
      [{ type: "request", id: "rq-aaaa01", guardian: SAM, label: "Parent" }, "guardian"],
      [{ type: "accept", id: "rq-aaaa01", sharing: SHARE_CATEGORY_ORDER }, "student"],
      [{ type: "make-code", code: "K7QM4TRX", made: NOW, sharing: ["practice", "completion"] }, "student"],
      [{ type: "enter-code", code: "K7QM4TRX", guardian: KIM, label: "Guardian" }, "guardian"],
    ]);

  it("keeps each guardian's categories apart", () => {
    const links = two().relationships.filter((item) => item.kind === "link");
    expect(links.map((item) => [item.guardian.name, item.sharing])).toEqual([
      ["Sam Morgan", SHARE_CATEGORY_ORDER],
      ["Kim Lee", ["practice", "completion"]],
    ]);
  });

  it("changes sharing for the student only, within the five, and only when it differs", () => {
    const book = two();
    const sam = linkIdFor("rq-aaaa01");
    const narrowed = relationshipAction(book, { type: "set-sharing", id: sam, sharing: ["results"] }, ctx("student"));
    expect(narrowed.book.relationships.find((item) => item.id === sam)!.sharing).toEqual(["results"]);
    expect(narrowed.book.relationships.find((item) => item.id === sam)!.events.at(-1)).toEqual({ day: DAY, kind: "sharing" });
    const same = relationshipAction(narrowed.book, { type: "set-sharing", id: sam, sharing: ["results"] }, ctx("student"));
    expect(same.book).toBe(narrowed.book);
    expect(relationshipAction(book, { type: "set-sharing", id: sam, sharing: [] }, ctx("guardian")).outcome.kind).toBe("refused");
  });

  it("ends one link, by either side, without saying who, and leaves the other as it was (SG8)", () => {
    const book = two();
    const sam = linkIdFor("rq-aaaa01");
    for (const actor of ["student", "guardian"] as const) {
      const ended = relationshipAction(book, { type: "end", id: sam }, ctx(actor));
      const link = ended.book.relationships.find((item) => item.id === sam)!;
      expect(studentSees(link, DAY)).toBe("ended");
      expect(guardianSees(link, DAY)).toBe("access-ended");
      expect(link.events.at(-1)).toEqual({ day: DAY, kind: "ended" });
      const other = ended.book.relationships.find((item) => item.kind === "link" && item.id !== sam)!;
      expect(other).toBe(book.relationships.find((item) => item.id === other.id));
      expect(relationshipAction(ended.book, { type: "set-sharing", id: sam, sharing: [] }, ctx("student")).outcome.kind).toBe("refused");
    }
  });

  it("puts this student on every record it makes", () => {
    expect(new Set(two().relationships.map((item) => item.student.key))).toEqual(new Set([STUDENT.key]));
  });
});

describe("the student's store (pc_guardian_links_v1)", () => {
  const book = () => everyKind();

  it("reads only whole records that belong to the account asking", () => {
    const stored = JSON.stringify({ books: { [STUDENT.key]: book() }, preview: { scenario: null, sections: "ready", failNext: false } });
    expect(parseStoredLinks(stored).books[STUDENT.key]).toEqual(book());
    // The same records filed under another account are dropped: each names its own student.
    const misfiled = parseStoredLinks(JSON.stringify({ books: { [OTHER.key]: book() } }));
    expect(misfiled.books[OTHER.key]).toEqual({ relationships: [], codes: book().codes });
  });

  it("drops malformed records, unknown categories and bad ids, and never throws", () => {
    const good = book().relationships[0]!;
    for (const bad of [
      { ...good, id: "sam.morgan@example.com" },
      { ...good, kind: "friend" },
      { ...good, status: "linked" },
      { ...good, sharing: ["practice", "answers"] },
      { ...good, guardian: { ...good.guardian, address: "not an address" } },
      { ...good, events: [{ day: "yesterday", kind: "requested" }] },
      { ...good, student: { key: OTHER.key, name: OTHER.name } },
      null,
      "rq-aaaa01",
    ]) {
      expect(parseRelationship(bad, STUDENT.key)).toBeNull();
    }
    expect(parseBook({ relationships: [good, good], codes: [{ code: "K7QM4TRO" }] }, STUDENT.key)).toEqual({ relationships: [good], codes: [] });
    for (const raw of ["", "{", "[]", "null", JSON.stringify({ books: [] }), JSON.stringify({ books: { [STUDENT.key]: "x" } })]) {
      expect(() => parseStoredLinks(raw)).not.toThrow();
    }
    expect(parseStoredLinks(JSON.stringify({ books: {}, preview: { sections: "slow", failNext: "yes" } })).preview).toEqual({ scenario: null, sections: "ready", failNext: false });
    expect(GUARDIAN_LINKS_KEY).toBe("pc_guardian_links_v1");
  });
});

describe("the synthetic student sample (PD3)", () => {
  it("builds every scenario through the lifecycle, for the student it's built for, with fixed dates", () => {
    expect(STUDENT_SAMPLE.note).toMatch(/^Synthetic/);
    for (const { id } of STUDENT_SAMPLE.scenarios) {
      const book = STUDENT_SAMPLE.build(id, STUDENT);
      expect(book.relationships.every((item) => item.student.key === STUDENT.key)).toBe(true);
      expect(book.relationships.every((item) => STUDENT_SAMPLE.isSample(item))).toBe(true);
      // The store reads back exactly what the sample built.
      expect(parseBook(JSON.parse(JSON.stringify(book)), STUDENT.key)).toEqual(book);
    }
    expect(STUDENT_SAMPLE.build("none", STUDENT)).toEqual(EMPTY_GUARDIAN_BOOK);
  });

  it("starts the sample student with two guardians and nothing waiting, so the approved Home is unchanged", () => {
    const book = STUDENT_SAMPLE.build(STUDENT_SAMPLE.defaultScenario, STUDENT);
    const states = book.relationships.map((item) => studentSees(item, DAY));
    expect(states.filter((state) => state === "linked")).toHaveLength(2);
    expect(states).not.toContain("waiting");
  });

  it("covers every state the section shows in 'Every state at once'", () => {
    const book = STUDENT_SAMPLE.build("all", STUDENT);
    const states = new Set(book.relationships.map((item) => studentSees(item, DAY)));
    for (const state of ["waiting", "linked", "open", "declined", "expired", "not-accepted", "cancelled", "ended", "answered"]) expect(states, state).toContain(state);
    expect(new Set(book.codes.map((code) => currentCodeState(code, "2026-12-08T10:00")))).toEqual(new Set(["used", "expired", "valid"]));
  });

  it("uses made-up example.com addresses only, never the guardian portal's sample family", () => {
    const book = STUDENT_SAMPLE.build("all", STUDENT);
    const family = new Set([SAMPLE_FAMILY.guardian.address, ...SAMPLE_FAMILY.children.map((child) => child.name)]);
    for (const item of book.relationships) {
      expect(item.guardian.address).toMatch(/@example\.com$/);
      expect(family.has(item.guardian.address)).toBe(false);
    }
    for (const guardian of STUDENT_SAMPLE.guardians) expect(family.has(guardian.name)).toBe(false);
  });
});

describe("the guardian portal and the shared contract stay in step (additive consistency)", () => {
  it("shares the five categories, in one order, with the guardian portal", () => {
    expect(ALL_CATEGORIES).toEqual(SHARE_CATEGORY_ORDER);
    expect(SHARE_CATEGORIES.map((category) => category.id)).toEqual(SHARE_CATEGORY_ORDER);
  });

  it("re-exports the same limits and defaults, unchanged", () => {
    expect(PARENT_LIMITS).toBe(PROTOTYPE_LIMITS);
    expect(PARENT_LIMITS).toEqual({ requestDays: 14, codeHours: 24, codeTries: 5, waitMinutes: 15 });
    expect(PARENT_INVITATION_DAYS).toBe(INVITATION_DAYS);
    expect(INVITATION_DAYS).toBe(14);
    expect(CODE_LIMITS).toBe(SIGN_IN_CODE_LIMITS);
    expect(CODE_LIMITS).toEqual({ length: 6, minutes: 10, resendSeconds: 60, resends: 3, tries: 5 });
    expect(CODE_LENGTH).toBe(LINK_CODE_LENGTH);
    for (const sent of ["2026-12-01", "2026-12-31", "2027-02-20"] as IsoDate[]) {
      const book = run(EMPTY_GUARDIAN_BOOK, [[{ type: "request", id: "rq-aaaa01", guardian: SAM, label: "Parent" }, "guardian", sent]]);
      expect(book.relationships[0]!.openUntil).toBe(parentRequestOpenUntil(sent));
      const invited = run(EMPTY_GUARDIAN_BOOK, [[{ type: "checkout-invite", id: "iv-0a1b2c3d4e", address: "jo.park@example.com", orderRef: "R", sent }, "system"]]);
      expect(invited.relationships[0]!.openUntil).toBe(parentInvitationOpenUntil(sent));
    }
  });

  it("reads and formats link codes the same way", () => {
    for (const typed of ["k7qm-4trx", " K7QM 4TRX ", "K7QM4TRXQQ", "k7qm-0o1l", ""]) {
      expect(normalizeLinkCode(typed)).toBe(normalizeCode(typed));
      expect(formatLinkCode(typed)).toBe(formatCode(typed));
    }
  });

  it("agrees on who answers what: the guardian's own rules match the lifecycle's projections", () => {
    const family = SAMPLE_FAMILY;
    // A request: sent, then answered by the student (simulated on the guardian side).
    const sent = applyLinkAction(EMPTY_LINKS, { type: "request", address: "sam.morgan@example.com", label: "Parent" }, family);
    expect(sent.outcome.kind).toBe("sent");
    const again = applyLinkAction(sent.state, { type: "request", address: "SAM.MORGAN@example.com", label: "Parent" }, family);
    expect(again.outcome.kind).toBe("already-waiting");
    const declined = applyLinkAction(sent.state, { type: "student-decline", id: sent.state.pending[0]!.id }, family);
    const expired = applyLinkAction(sent.state, { type: "expire", id: sent.state.pending[0]!.id }, family);
    // Declined and lapsed requests read the same to the guardian, on both sides (G15).
    expect(declined.state.notAccepted.map((item) => item.address)).toEqual(expired.state.notAccepted.map((item) => item.address));
    const lifecycleDeclined = run(EMPTY_GUARDIAN_BOOK, [
      [{ type: "request", id: "rq-aaaa01", guardian: SAM, label: "Parent" }, "guardian"],
      [{ type: "decline", id: "rq-aaaa01" }, "student"],
    ]).relationships[0]!;
    expect(guardianSees(lifecycleDeclined, DAY)).toBe("not-accepted");
    expect(guardianSees(run(EMPTY_GUARDIAN_BOOK, [[{ type: "request", id: "rq-aaaa01", guardian: SAM, label: "Parent" }, "guardian", isoDate("2026-11-01")]]).relationships[0]!, DAY)).toBe(
      "not-accepted",
    );

    // Sharing: the guardian side's own student simulation narrows within the five, like set-sharing.
    const child = family.children[0]!;
    const linked = { ...EMPTY_LINKS, linked: [child] };
    const narrowed = applyLinkAction(linked, { type: "student-share", linkId: child.id, shared: ["results", "practice", "answers" as ShareCategory] }, family);
    expect(narrowed.state.sharing[child.id]).toEqual(["practice", "results"]);
    // Ending says nothing about who did it, on either side (G16, SG8).
    const ended = applyLinkAction(linked, { type: "student-end", linkId: child.id }, family);
    expect(ended.state.history[child.id]!.at(-1)).toEqual({ day: family.asOf, kind: "ended" });
  });

  it("maps a student's cancelled checkout invitation to the guardian portal's existing 'unknown'", () => {
    const purchase = { paid: true, ref: "SO-2041", address: "jo.park@example.com", day: "2026-12-08", student: "Alex Student", boardCode: "CAIE", levelName: "IGCSE", owner: STUDENT.key };
    const list: readonly CheckoutInvitation[] = invitationsAfter([], purchase);
    const token = invitationToken("SO-2041", "jo.park@example.com", "Alex Student");
    expect(list).toEqual([expect.objectContaining({ token, owner: STUDENT.key })]);
    expect(invitationStatus(SAMPLE_FAMILY, token, {}, openInvitations(list)).status).toBe("open");

    // Only the account that made it can cancel it, and only once.
    expect(cancelledInvitations(list, token, OTHER.key, "2026-12-09")).toBe(list);
    const cancelled = cancelledInvitations(list, token, STUDENT.key, "2026-12-09");
    expect(cancelled[0]).toMatchObject({ token, cancelled: "2026-12-09" });
    expect(cancelledInvitations(cancelled, token, STUDENT.key, "2026-12-10")).toBe(cancelled);
    expect(invitationStatus(SAMPLE_FAMILY, token, {}, openInvitations(cancelled)).status).toBe("unknown");
    expect(invitationsOf(cancelled, STUDENT.key)).toHaveLength(1);
    expect(invitationsOf(cancelled, OTHER.key)).toHaveLength(0);
    // The token is unchanged by the owner id, and the same purchase reported again makes nothing new.
    expect(invitationsAfter(cancelled, purchase)).toBe(cancelled);
    expect(invitationsAfter(list, { ...purchase, owner: OTHER.key })).toBe(list);
  });
});
