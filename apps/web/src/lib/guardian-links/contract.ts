import type { IsoDate } from "@/lib/calendar-date";

/*
 * The relationship contract both sides of the Parent / Guardian prototype share (Phase 1B.12B,
 * approved 1B.12A §9.1, SG21): types and constants only, so the guardian portal (components/parent)
 * and the student's Account settings (components/account/guardians) describe a link the same way
 * without importing each other. It loads nothing at run time, reads no store and holds no data.
 *
 * Approved rules it names (PRODUCT §2 "Parent / Guardian Portal"): a link needs both people, each
 * signed in to their own account (G11, G12); several guardians per student, each link independent,
 * guardians never see one another (G13, G17); either side ends a link at once and neither is told
 * who did (G15, G16, SG8); the student alone chooses, for each guardian, which of five categories
 * that guardian sees, and the choice only narrows the approved matrix (G21); a checkout invitation
 * only after a successful payment, once per purchase, and paying never grants access (G25).
 *
 * PROTOTYPE ONLY. Nothing here is authorization: in production one server-side relationship
 * service owns these records and checks the actor's session and ownership on every action and read.
 */

/** Display labels chosen at linking (G9). They grant nothing: every link has the same scope. */
export type RelationshipLabel = "Parent" | "Guardian";

/**
 * The academic categories a student chooses to share with each guardian (G21, approved 16 Dec 2026):
 * the approved matrix's Shared and Summary rows. A student can only narrow them for one guardian.
 * Nothing private is ever a category.
 */
export type ShareCategory = "practice" | "results" | "completion" | "days" | "finished";

/** The five categories in their one order, on both sides. A link not narrowed shares all of them. */
export const SHARE_CATEGORY_ORDER: readonly ShareCategory[] = ["practice", "results", "completion", "days", "finished"];

/**
 * An event in a link's history, as the guardian portal records it (1D.3): "checkout" is the
 * student's Student Plan purchase with this guardian's address, "verified" the guardian then
 * confirming that address and accepting.
 */
export type LinkEventKind = "requested" | "accepted" | "code" | "checkout" | "verified" | "sharing" | "ended";

/** The guardian's kinds, plus three that only the student's side shows. */
export type RelationshipEventKind = LinkEventKind | "declined" | "expired" | "cancelled";

/** How a link started: their request, your one-time code, or your Student Plan checkout. */
export type RelationshipOrigin = "guardian-request" | "student-code" | "checkout-invitation";

/** Who acts. "system" is time passing or a successful demo payment, never a person. */
export type Actor = "student" | "guardian" | "system";

/** A request waiting for the student, an invitation their checkout made, or a link. */
export type RelationshipKind = "request" | "invitation" | "link";

/**
 * Where a record stands. A request or invitation is "waiting", then "accepted" (it made a link),
 * "declined", "expired" or "cancelled" (the guardian withdrew a request, or the student cancelled
 * an invitation). A link is "linked", then "ended".
 */
export type RelationshipStatus = "waiting" | "accepted" | "declined" | "expired" | "cancelled" | "linked" | "ended";

export interface RelationshipEvent {
  readonly day: IsoDate;
  readonly kind: RelationshipEventKind;
}

/** The guardian, as the student's side knows them: an opaque key, their name once known, their sign-in address. */
export interface GuardianParty {
  readonly key: string;
  /** Null for a checkout invitation nobody has accepted yet: only the address is known. */
  readonly name: string | null;
  readonly address: string;
}

/** The student: an opaque key (the demo account's owner id), and the name they chose. */
export interface StudentParty {
  readonly key: string;
  readonly name: string;
}

/**
 * One relationship record. Ids are opaque and prefixed by kind ("rq-" a request, "iv-" a checkout
 * invitation, "lk-" a link), never a name or address, so an address bar reveals nothing.
 */
export interface Relationship {
  readonly id: string;
  readonly kind: RelationshipKind;
  readonly origin: RelationshipOrigin;
  readonly status: RelationshipStatus;
  readonly label: RelationshipLabel;
  readonly guardian: GuardianParty;
  readonly student: StudentParty;
  /** A link's categories, in `SHARE_CATEGORY_ORDER`; a request or invitation shares nothing. */
  readonly sharing: readonly ShareCategory[];
  readonly events: readonly RelationshipEvent[];
  /** A request or invitation: the day it was sent. A link: the day it was made. */
  readonly sent: IsoDate;
  /** The last day a request or invitation can be accepted (prototype default, G14); null for a link. */
  readonly openUntil: IsoDate | null;
  /** The day it stopped waiting, or the day a link ended. */
  readonly closed: IsoDate | null;
  /** An accepted request or invitation: the link it made (or the one that already existed, SG16). */
  readonly linkId: string | null;
  /** A checkout invitation: the demo order it came from. */
  readonly orderRef: string | null;
}

export type LinkCodeState = "valid" | "used" | "expired" | "cancelled";

/**
 * A one-time code the student made (G11). Whoever enters it, signed in as a parent or guardian, is
 * linked with the categories the student chose before making it (SG13). One works at a time (PD2).
 * Times are local "YYYY-MM-DDTHH:MM" strings on the prototype's clock.
 */
export interface LinkCode {
  /** Eight letters and digits, stored without the dash. */
  readonly code: string;
  readonly made: string;
  readonly until: string;
  readonly sharing: readonly ShareCategory[];
  readonly state: LinkCodeState;
  /** Who linked with it, once used. */
  readonly usedBy: { readonly linkId: string; readonly name: string } | null;
  readonly closed: IsoDate | null;
}

/** Everything one student's side holds: their relationships and their codes (latest last). */
export interface GuardianBook {
  readonly relationships: readonly Relationship[];
  readonly codes: readonly LinkCode[];
}

export const EMPTY_GUARDIAN_BOOK: GuardianBook = { relationships: [], codes: [] };

/**
 * Lifetimes and limits are not decided (G14). These are the reversible prototype defaults both sides
 * show, labelled wherever they appear: a request stays open 14 days; a link code works once, for 24
 * hours, with 5 tries before a 15-minute wait.
 */
export const PROTOTYPE_LIMITS = { requestDays: 14, codeHours: 24, codeTries: 5, waitMinutes: 15 } as const;

/** A checkout invitation stays open this long after it is sent (prototype default, G14). */
export const INVITATION_DAYS = 14;

/** The guardian's sign-in code (prototype default, G14): 6 digits, 10 minutes, 5 tries, 3 new codes a minute apart. */
export const SIGN_IN_CODE_LIMITS = { length: 6, minutes: 10, resendSeconds: 60, resends: 3, tries: 5 } as const;

/** A link code's length, and the letters and digits it uses: none that can be misread (no 0, O, 1, I or L). */
export const LINK_CODE_LENGTH = 8;
export const LINK_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
