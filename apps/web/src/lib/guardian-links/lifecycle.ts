import { addDays, compareDates, type IsoDate } from "@/lib/calendar-date";
import {
  INVITATION_DAYS,
  LINK_CODE_ALPHABET,
  LINK_CODE_LENGTH,
  PROTOTYPE_LIMITS,
  SHARE_CATEGORY_ORDER,
  type Actor,
  type GuardianBook,
  type GuardianParty,
  type LinkCode,
  type LinkCodeState,
  type Relationship,
  type RelationshipEvent,
  type RelationshipKind,
  type RelationshipLabel,
  type RelationshipStatus,
  type ShareCategory,
  type StudentParty,
} from "./contract";

/*
 * One pure state machine for a student's links (Phase 1B.12B, approved 1B.12A §9.2): the single
 * statement of who may do what, and of what each side is told. The student's Account settings run
 * every action through it, and a consistency test keeps the guardian portal's own linking rules
 * (components/parent/links.ts) in step with it. It loads only the contract and the date helpers,
 * reads no store and calls nothing: the same inputs always give the same result, and an action that
 * isn't allowed returns the book it was given, unchanged.
 *
 * PROTOTYPE ONLY: in production these checks run on the server against signed-in sessions.
 */

export type RelationshipAction =
  /** A guardian asks to link with this student, by their email address. */
  | { readonly type: "request"; readonly id: string; readonly guardian: GuardianParty; readonly label: RelationshipLabel }
  /** The guardian withdraws their request. */
  | { readonly type: "cancel-request"; readonly id: string }
  /** The student accepts a request, with the categories they chose. */
  | { readonly type: "accept"; readonly id: string; readonly sharing: readonly ShareCategory[] }
  | { readonly type: "decline"; readonly id: string }
  /** Time runs out on a request or an invitation. */
  | { readonly type: "expire"; readonly id: string }
  /** The student makes a one-time code, with the categories whoever uses it will see. */
  | { readonly type: "make-code"; readonly code: string; readonly made: string; readonly sharing: readonly ShareCategory[] }
  | { readonly type: "cancel-code" }
  | { readonly type: "expire-code" }
  /** A guardian, signed in to their own account, enters the student's code. */
  | { readonly type: "enter-code"; readonly code: string; readonly guardian: GuardianParty; readonly label: RelationshipLabel }
  /** A successful demo payment with a guardian's address made an invitation (G25). */
  | { readonly type: "checkout-invite"; readonly id: string; readonly address: string; readonly orderRef: string; readonly sent: IsoDate }
  | { readonly type: "cancel-invitation"; readonly id: string }
  /** The invited guardian proved the address and accepted. */
  | { readonly type: "accept-invitation"; readonly id: string; readonly guardian: GuardianParty; readonly label: RelationshipLabel }
  | { readonly type: "decline-invitation"; readonly id: string }
  /** The student changes what one guardian sees (built for the student in 1B.12C). */
  | { readonly type: "set-sharing"; readonly id: string; readonly sharing: readonly ShareCategory[] }
  | { readonly type: "end"; readonly id: string };

export type RelationshipActionType = RelationshipAction["type"];

type Target = "new" | RelationshipKind | "code";

export interface Permission {
  /** Who may take the action. Anyone else is refused. */
  readonly actors: readonly Actor[];
  /** What it acts on: a new record, an existing request, invitation or link, or the student's code. */
  readonly on: readonly Target[];
  /** The states it may start from (empty for a new record or a new code). */
  readonly from: readonly (RelationshipStatus | LinkCodeState)[];
}

/**
 * Who may do what (1B.12A §9.2). Sharing changes come from the student alone; either side may end a
 * link; a guardian never answers for the student, and the student never answers for a guardian.
 * Anything else is refused and changes nothing.
 */
export const PERMISSIONS: Readonly<Record<RelationshipActionType, Permission>> = {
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

export type RelationshipOutcome =
  /** Not allowed for this actor or from this state: nothing changed. */
  | { readonly kind: "refused" }
  /** A request: "Request sent", the same answer whether or not it added anything (J15). */
  | { readonly kind: "sent" }
  | { readonly kind: "linked"; readonly linkId: string }
  /** The guardian was already linked: nothing new, and a code used for it is spent (J15, SG16). */
  | { readonly kind: "already-linked"; readonly linkId: string }
  /** A wrong, expired, cancelled or used code: one neutral answer, and the student is told nothing (SG20). */
  | { readonly kind: "code-failed" }
  | { readonly kind: "done" };

export interface ActionContext {
  readonly actor: Actor;
  /** Today on the prototype's clock. */
  readonly today: IsoDate;
  /** Now on the prototype's clock, "YYYY-MM-DDTHH:MM" (codes only). */
  readonly now: string;
  /** Whose book this is. */
  readonly student: StudentParty;
}

/* ---------- Pure helpers ---------- */

function fnv(text: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/**
 * The opaque id of the link a request, an invitation or a code makes. For a checkout invitation it
 * is the same id the guardian portal gives it (`invitationLinkId` in lib/guardian-invitation.ts).
 */
export function linkIdFor(source: string): string {
  return `lk-${fnv(`link:${source}`)}`;
}

/** A guardian's opaque key in the prototype: one per sign-in address, whatever its case. */
export function guardianKeyFor(address: string): string {
  return `gk-${fnv(`guardian:${address.trim().toLowerCase()}`)}`;
}

/** The last day a request can be answered (prototype default, G14). */
export function requestOpenUntil(sent: IsoDate): IsoDate {
  return addDays(sent, PROTOTYPE_LIMITS.requestDays);
}

/** The last day a checkout invitation can be accepted (prototype default, G14). */
export function invitationOpenUntil(sent: IsoDate): IsoDate {
  return addDays(sent, INVITATION_DAYS);
}

/** "YYYY-MM-DDTHH:MM" plus some hours, on the same clock (no time zone is involved). */
export function addHours(stamp: string, hours: number): string {
  return new Date(Date.parse(`${stamp}:00Z`) + hours * 3_600_000).toISOString().slice(0, 16);
}

/** Only the five approved categories, each once, in their one order: a student can't add another. */
export function normalizeSharing(sharing: readonly ShareCategory[]): readonly ShareCategory[] {
  return SHARE_CATEGORY_ORDER.filter((category) => sharing.includes(category));
}

const CODE_DROP = new RegExp(`[^${LINK_CODE_ALPHABET}]`, "g");

/** Capitals, no spaces or dashes, only letters and digits that can't be misread, at most eight. */
export function normalizeLinkCode(value: string): string {
  return value.toUpperCase().replace(/[\s-]/g, "").replace(CODE_DROP, "").slice(0, LINK_CODE_LENGTH);
}

export function isLinkCode(value: string): boolean {
  return value.length === LINK_CODE_LENGTH && normalizeLinkCode(value) === value;
}

/** "K7QM4TRX" → "K7QM-4TRX", as both portals show it. */
export function formatLinkCode(value: string): string {
  const code = normalizeLinkCode(value);
  return code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

/** A code from a source of random numbers in [0, 1). In production the server makes it. */
export function generateLinkCode(random: () => number): string {
  let code = "";
  for (let index = 0; index < LINK_CODE_LENGTH; index += 1) code += LINK_CODE_ALPHABET[Math.floor(random() * LINK_CODE_ALPHABET.length) % LINK_CODE_ALPHABET.length];
  return code;
}

/* ---------- Where a record stands now ---------- */

/** A waiting request or invitation past its last day has expired, whether or not anyone recorded it. */
export function currentStatus(rel: Relationship, today: IsoDate): RelationshipStatus {
  if (rel.status === "waiting" && rel.openUntil && compareDates(rel.openUntil, today) < 0) return "expired";
  return rel.status;
}

/** The day a record stopped waiting (or a link ended); for a lapsed one, the day after its last day. */
export function closedOn(rel: Relationship, today: IsoDate): IsoDate | null {
  if (rel.closed) return rel.closed;
  if (currentStatus(rel, today) === "expired" && rel.openUntil) return addDays(rel.openUntil, 1);
  return null;
}

/** A valid code past its time has expired. */
export function currentCodeState(code: LinkCode, now: string): LinkCodeState {
  if (code.state === "valid" && code.until <= now) return "expired";
  return code.state;
}

/** The student's code that works now, if any (one at a time, PD2). */
export function activeCode(book: GuardianBook, now: string): LinkCode | null {
  return book.codes.find((code) => currentCodeState(code, now) === "valid") ?? null;
}

/** The student's latest code, whatever its state. */
export function latestCode(book: GuardianBook): LinkCode | null {
  return book.codes[book.codes.length - 1] ?? null;
}

/* ---------- What each side is told ---------- */

/**
 * The student's view of a record. An accepted request or invitation is "answered" (its link shows
 * instead), and a request the guardian withdrew is "withdrawn": the row simply goes (J4). A declined
 * or lapsed checkout invitation is one neutral "not-accepted" (SG9). Who ended a link is never said (SG8).
 */
export type StudentState = "waiting" | "open" | "linked" | "declined" | "expired" | "not-accepted" | "cancelled" | "ended" | "answered" | "withdrawn";

export function studentSees(rel: Relationship, today: IsoDate): StudentState {
  const status = currentStatus(rel, today);
  if (rel.kind === "link") return status === "linked" ? "linked" : "ended";
  if (status === "accepted") return "answered";
  if (rel.kind === "request") {
    if (status === "waiting") return "waiting";
    if (status === "cancelled") return "withdrawn";
    return status === "declined" ? "declined" : "expired";
  }
  if (status === "waiting") return "open";
  return status === "cancelled" ? "cancelled" : "not-accepted";
}

/** Where a record shows in the student's section, or null when it shows nowhere. */
export type StudentGroup = "waiting" | "guardians" | "started" | "ended";

export function studentGroup(state: StudentState): StudentGroup | null {
  switch (state) {
    case "waiting":
      return "waiting";
    case "linked":
      return "guardians";
    case "open":
      return "started";
    case "answered":
    case "withdrawn":
      return null;
    default:
      return "ended";
  }
}

/**
 * The guardian's view of the same record, in the guardian portal's own states: a declined or lapsed
 * request is one "Not accepted" (G15), an ended link "Access ended" whoever ended it (G16), and a
 * cancelled checkout invitation reads like any link that doesn't work (SG10: nothing disclosed).
 */
export type GuardianState =
  | "request-sent"
  | "not-accepted"
  | "linked"
  | "access-ended"
  | "invitation-open"
  | "invitation-used"
  | "invitation-declined"
  | "invitation-expired"
  | "invitation-unknown"
  | "none";

export function guardianSees(rel: Relationship, today: IsoDate): GuardianState {
  const status = currentStatus(rel, today);
  if (rel.kind === "link") return status === "linked" ? "linked" : "access-ended";
  if (rel.kind === "request") {
    if (status === "waiting") return "request-sent";
    if (status === "accepted") return "linked";
    if (status === "cancelled") return "none";
    return "not-accepted";
  }
  switch (status) {
    case "waiting":
      return "invitation-open";
    case "accepted":
      return "invitation-used";
    case "declined":
      return "invitation-declined";
    case "expired":
      return "invitation-expired";
    default:
      return "invitation-unknown";
  }
}

/* ---------- Actions ---------- */

const refused = (book: GuardianBook) => ({ book, outcome: { kind: "refused" } as const });

function replace(book: GuardianBook, next: Relationship, added?: Relationship): GuardianBook {
  const relationships = book.relationships.map((item) => (item.id === next.id ? next : item));
  return { ...book, relationships: added ? [...relationships, added] : relationships };
}

function withEvent(rel: Relationship, event: RelationshipEvent): readonly RelationshipEvent[] {
  return [...rel.events, event];
}

/** Only the three fields a record keeps about a guardian, whatever else the caller's object carries. */
function party(guardian: GuardianParty): GuardianParty {
  return { key: guardian.key, name: guardian.name, address: guardian.address };
}

/** The guardian's active link with this student, if they have one. */
function linkedWith(book: GuardianBook, guardianKey: string): Relationship | null {
  return book.relationships.find((item) => item.kind === "link" && item.status === "linked" && item.guardian.key === guardianKey) ?? null;
}

function newLink(
  id: string,
  origin: Relationship["origin"],
  guardian: GuardianParty,
  label: RelationshipLabel,
  sharing: readonly ShareCategory[],
  events: readonly RelationshipEvent[],
  ctx: ActionContext,
): Relationship {
  return {
    id,
    kind: "link",
    origin,
    status: "linked",
    label,
    guardian,
    student: ctx.student,
    sharing: normalizeSharing(sharing),
    events,
    sent: ctx.today,
    openUntil: null,
    closed: null,
    linkId: null,
    orderRef: null,
  };
}

/** Whether the permission table allows this action, by this actor, on a record or code in this state. */
export function isAllowed(type: RelationshipActionType, actor: Actor, on: Target, state?: RelationshipStatus | LinkCodeState): boolean {
  const rule = PERMISSIONS[type];
  if (!rule.actors.includes(actor) || !rule.on.includes(on)) return false;
  return rule.from.length === 0 ? state === undefined : state !== undefined && rule.from.includes(state);
}

/**
 * One step for one student's book. Checks the permission table first (actor, record kind and its
 * state now), then applies the step. A refused step returns the same book object.
 */
export function relationshipAction(book: GuardianBook, action: RelationshipAction, ctx: ActionContext): { book: GuardianBook; outcome: RelationshipOutcome } {
  const { actor, today } = ctx;
  const find = (id: string) => book.relationships.find((item) => item.id === id) ?? null;
  const allowedOn = (rel: Relationship | null): rel is Relationship => !!rel && isAllowed(action.type, actor, rel.kind, currentStatus(rel, today));

  switch (action.type) {
    case "request": {
      if (!isAllowed("request", actor, "new") || !/^rq-[0-9a-z]{4,16}$/.test(action.id) || find(action.id)) return refused(book);
      // Already waiting, or already linked: the guardian hears "Request sent" either way, and the
      // student sees nothing new (J15).
      const waiting = book.relationships.some((item) => item.kind === "request" && item.guardian.key === action.guardian.key && currentStatus(item, today) === "waiting");
      if (waiting || linkedWith(book, action.guardian.key)) return { book, outcome: { kind: "sent" } };
      const request: Relationship = {
        id: action.id,
        kind: "request",
        origin: "guardian-request",
        status: "waiting",
        label: action.label,
        guardian: party(action.guardian),
        student: ctx.student,
        sharing: [],
        events: [{ day: today, kind: "requested" }],
        sent: today,
        openUntil: requestOpenUntil(today),
        closed: null,
        linkId: null,
        orderRef: null,
      };
      return { book: { ...book, relationships: [...book.relationships, request] }, outcome: { kind: "sent" } };
    }
    case "cancel-request":
    case "decline":
    case "expire":
    case "cancel-invitation":
    case "decline-invitation": {
      const rel = find(action.id);
      if (!allowedOn(rel)) return refused(book);
      const status: RelationshipStatus =
        action.type === "expire" ? "expired" : action.type === "decline" || action.type === "decline-invitation" ? "declined" : "cancelled";
      const kind = status === "expired" ? "expired" : status === "declined" ? "declined" : "cancelled";
      return { book: replace(book, { ...rel, status, closed: today, events: withEvent(rel, { day: today, kind }) }), outcome: { kind: "done" } };
    }
    case "accept":
    case "accept-invitation": {
      const rel = find(action.id);
      if (!allowedOn(rel)) return refused(book);
      const guardian: GuardianParty = action.type === "accept" ? rel.guardian : { ...rel.guardian, key: action.guardian.key, name: action.guardian.name };
      const existing = linkedWith(book, guardian.key);
      if (existing) {
        // SG16: nothing changes for a guardian already linked; the request or invitation is answered.
        return { book: replace(book, { ...rel, guardian, status: "accepted", closed: today, linkId: existing.id }), outcome: { kind: "already-linked", linkId: existing.id } };
      }
      const id = linkIdFor(rel.id);
      if (find(id)) return refused(book);
      const link =
        action.type === "accept"
          ? newLink(id, "guardian-request", guardian, rel.label, action.sharing, [...rel.events, { day: today, kind: "accepted" }], ctx)
          : // A checkout invitation shares every category until the student narrows it (G21's default).
            newLink(id, "checkout-invitation", guardian, action.label, SHARE_CATEGORY_ORDER, [...rel.events, { day: today, kind: "verified" }], ctx);
      return {
        book: replace(book, { ...rel, guardian, status: "accepted", closed: today, linkId: id }, link),
        outcome: { kind: "linked", linkId: id },
      };
    }
    case "make-code": {
      if (!isAllowed("make-code", actor, "code") || !isLinkCode(action.code) || book.codes.some((code) => code.code === action.code)) return refused(book);
      if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(action.made)) return refused(book);
      // One code at a time (PD2): a new one stops the one that worked.
      const codes = book.codes.map((code) => (currentCodeState(code, ctx.now) === "valid" ? { ...code, state: "cancelled" as const, closed: today } : code));
      const code: LinkCode = {
        code: action.code,
        made: action.made,
        until: addHours(action.made, PROTOTYPE_LIMITS.codeHours),
        sharing: normalizeSharing(action.sharing),
        state: "valid",
        usedBy: null,
        closed: null,
      };
      return { book: { ...book, codes: [...codes, code] }, outcome: { kind: "done" } };
    }
    case "cancel-code":
    case "expire-code": {
      const code = activeCode(book, ctx.now);
      if (!code || !isAllowed(action.type, actor, "code", "valid")) return refused(book);
      const state = action.type === "cancel-code" ? ("cancelled" as const) : ("expired" as const);
      return { book: { ...book, codes: book.codes.map((item) => (item === code ? { ...item, state, closed: today } : item)) }, outcome: { kind: "done" } };
    }
    case "enter-code": {
      if (!PERMISSIONS["enter-code"].actors.includes(actor)) return refused(book);
      const wanted = normalizeLinkCode(action.code);
      const code = book.codes.find((item) => item.code === wanted) ?? null;
      // Wrong, expired, cancelled or used: one neutral answer, and the student's book doesn't change (SG20).
      if (!code || !isAllowed("enter-code", actor, "code", currentCodeState(code, ctx.now))) return { book, outcome: { kind: "code-failed" } };
      const existing = linkedWith(book, action.guardian.key);
      const linkId = existing?.id ?? linkIdFor(`${code.code}|${action.guardian.key}`);
      const used: LinkCode = { ...code, state: "used", usedBy: { linkId, name: existing?.guardian.name ?? action.guardian.name ?? action.guardian.address }, closed: today };
      const codes = book.codes.map((item) => (item === code ? used : item));
      if (existing) return { book: { ...book, codes }, outcome: { kind: "already-linked", linkId } };
      if (find(linkId)) return refused(book);
      const link = newLink(linkId, "student-code", party(action.guardian), action.label, code.sharing, [{ day: today, kind: "code" }], ctx);
      return { book: { relationships: [...book.relationships, link], codes }, outcome: { kind: "linked", linkId } };
    }
    case "checkout-invite": {
      if (!isAllowed("checkout-invite", actor, "new")) return refused(book);
      // Once per purchase: the same invitation reported again adds nothing.
      if (find(action.id)) return { book, outcome: { kind: "done" } };
      const address = action.address.trim().toLowerCase();
      const invitation: Relationship = {
        id: action.id,
        kind: "invitation",
        origin: "checkout-invitation",
        status: "waiting",
        label: "Parent",
        guardian: { key: guardianKeyFor(address), name: null, address },
        student: ctx.student,
        sharing: [],
        events: [{ day: action.sent, kind: "checkout" }],
        sent: action.sent,
        openUntil: invitationOpenUntil(action.sent),
        closed: null,
        linkId: null,
        orderRef: action.orderRef,
      };
      return { book: { ...book, relationships: [...book.relationships, invitation] }, outcome: { kind: "done" } };
    }
    case "set-sharing": {
      const rel = find(action.id);
      if (!allowedOn(rel)) return refused(book);
      const sharing = normalizeSharing(action.sharing);
      if (sharing.length === rel.sharing.length && sharing.every((category) => rel.sharing.includes(category))) return { book, outcome: { kind: "done" } };
      return { book: replace(book, { ...rel, sharing, events: withEvent(rel, { day: today, kind: "sharing" }) }), outcome: { kind: "done" } };
    }
    case "end": {
      const rel = find(action.id);
      if (!allowedOn(rel)) return refused(book);
      return { book: replace(book, { ...rel, status: "ended", closed: today, events: withEvent(rel, { day: today, kind: "ended" }) }), outcome: { kind: "done" } };
    }
  }
}
