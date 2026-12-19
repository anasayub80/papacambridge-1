import type { ChildLink, ClosedRequest, EndedLink, LinkEvent, PendingRequest, RelationshipLabel, SampleFamily, ShareCategory } from "@/data/parent/model";
import { addDays, type IsoDate } from "@/lib/calendar-date";
import { PROTOTYPE_LIMITS } from "@/lib/guardian-links/contract";
import { ALL_CATEGORIES } from "./sharing";

/*
 * The prototype's stand-in for the linking service (Phase 1D.3A), as pure functions over the
 * synthetic family. Nothing is sent, saved or verified, and no answer here is authorization.
 *
 * The approved rules it follows (1D.1 §4, G11–G17, G21):
 * - a link needs both people: the guardian's request and the student's acceptance in their own
 *   account, or the student's one-time code and the guardian entering it;
 * - an email address alone shows nothing: "Request sent" reads the same whether or not a student
 *   uses the address;
 * - a wrong, expired or used code gets one neutral answer;
 * - declined and expired requests read the same ("Not accepted", G15);
 * - either side may end a link at once and the guardian is not told which (G16);
 * - every link is separate, and guardians never see one another (G13, G17);
 * - the student may narrow what each guardian sees (G21), never widen it.
 */

/**
 * Invitation and code lifetimes and limits are not decided (G14). These are reversible prototype
 * defaults, labelled wherever they show, shared with the student's side through the relationship
 * contract (Phase 1B.12B) and re-exported here unchanged.
 */
export { PROTOTYPE_LIMITS };

export const LIMITS_NOTE = `Prototype defaults, not decided yet: a request stays open for ${PROTOTYPE_LIMITS.requestDays} days, and a link code works once, for ${PROTOTYPE_LIMITS.codeHours} hours, with ${PROTOTYPE_LIMITS.codeTries} tries before a ${PROTOTYPE_LIMITS.waitMinutes}-minute wait.`;

/** The day a request stops waiting (prototype default). */
export function requestOpenUntil(sent: IsoDate): IsoDate {
  return addDays(sent, PROTOTYPE_LIMITS.requestDays);
}

/* ---------- Addresses and codes ---------- */

export function normalizeAddress(value: string): string {
  return value.trim().toLowerCase();
}

export function addressProblem(value: string): string | null {
  const address = value.trim();
  if (!address) return "Enter your child’s email address.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(address)) return "Enter an email address like name@example.com.";
  return null;
}

/** Letters and digits that can't be misread: no 0, O, 1, I or L. */
const CODE_LETTERS = /[^ABCDEFGHJKMNPQRSTUVWXYZ23456789]/g;
export const CODE_LENGTH = 8;

/** What a code field keeps: capitals, no spaces or dashes, at most eight characters. */
export function normalizeCode(value: string): string {
  return value.toUpperCase().replace(/[\s-]/g, "").replace(CODE_LETTERS, "").slice(0, CODE_LENGTH);
}

/** "K7QM4TRX" → "K7QM-4TRX", as the student's account shows it. */
export function formatCode(value: string): string {
  const code = normalizeCode(value);
  return code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

export function linkCodeProblem(value: string): string | null {
  const code = normalizeCode(value);
  if (!code) return "Enter the code your child gave you.";
  if (code.length < CODE_LENGTH) return `The code has ${CODE_LENGTH} letters and numbers.`;
  return null;
}

/** A short opaque id for a new sample request (never the address itself). */
function requestId(address: string): string {
  let hash = 0x811c9dc5;
  for (const char of address) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193) >>> 0;
  return `rq-${hash.toString(16).padStart(8, "0").slice(0, 6)}`;
}

/* ---------- State and actions ---------- */

/** One guardian's links, as the server would hold them. */
export interface LinkState {
  /** Active links: the child switcher and the only children whose information shows. */
  readonly linked: readonly ChildLink[];
  readonly pending: readonly PendingRequest[];
  readonly notAccepted: readonly ClosedRequest[];
  readonly ended: readonly EndedLink[];
  /** What the student shares with this guardian, by link id; a link not listed shares every category. */
  readonly sharing: Readonly<Record<string, readonly ShareCategory[]>>;
  readonly history: Readonly<Record<string, readonly LinkEvent[]>>;
  /** Wrong codes entered since the last link (prototype attempt limit, G14). */
  readonly failedCodes: number;
  readonly usedCodes: readonly string[];
}

export const EMPTY_LINKS: LinkState = { linked: [], pending: [], notAccepted: [], ended: [], sharing: {}, history: {}, failedCodes: 0, usedCodes: [] };

export type LinkAction =
  | { readonly type: "request"; readonly address: string; readonly label: RelationshipLabel }
  | { readonly type: "cancel"; readonly id: string }
  | { readonly type: "send-again"; readonly id: string }
  | { readonly type: "dismiss"; readonly id: string }
  | { readonly type: "code"; readonly code: string; readonly label: RelationshipLabel }
  | { readonly type: "end"; readonly linkId: string }
  // The student's side, simulated by a reviewer (G28). In production these happen in the student's
  // own account, never from the guardian's portal.
  | { readonly type: "student-accept"; readonly id: string }
  | { readonly type: "student-decline"; readonly id: string }
  | { readonly type: "expire"; readonly id: string }
  | { readonly type: "student-share"; readonly linkId: string; readonly shared: readonly ShareCategory[] }
  | { readonly type: "student-end"; readonly linkId: string };

export type LinkOutcome =
  | { readonly kind: "sent"; readonly address: string }
  | { readonly kind: "already-waiting"; readonly request: PendingRequest }
  | { readonly kind: "linked"; readonly link: ChildLink }
  | { readonly kind: "already-linked"; readonly link: ChildLink }
  /** A wrong, expired or used code: one neutral answer. */
  | { readonly kind: "code-failed" }
  | { readonly kind: "wait" }
  | { readonly kind: "done" }
  | { readonly kind: "none" };

const withEvent = (state: LinkState, linkId: string, event: LinkEvent) => ({ ...state.history, [linkId]: [...(state.history[linkId] ?? []), event] });

/**
 * The sample student who answers a request in the reviewer's simulation: the waiting sample's own,
 * otherwise one not linked yet, a student with no link history first (so Jonah, in the sample family).
 */
export function sampleStudentFor(state: LinkState, family: SampleFamily, id: string): ChildLink | null {
  const free = (linkId: string) => !state.linked.some((link) => link.id === linkId);
  if (id === family.pending.id && free(family.pendingStudent)) return family.children.find((child) => child.id === family.pendingStudent) ?? null;
  const open = [...family.children].reverse().filter((child) => free(child.id) && !state.ended.some((link) => link.id === child.id));
  return open.find((child) => !state.history[child.id]?.length) ?? open[0] ?? null;
}

function link(state: LinkState, child: ChildLink, label: RelationshipLabel, day: IsoDate, events: readonly LinkEvent[]): LinkState {
  const linked: ChildLink = { ...child, label, linkedSince: day };
  return {
    ...state,
    linked: [...state.linked, linked],
    ended: state.ended.filter((item) => item.id !== child.id),
    history: { ...state.history, [child.id]: [...(state.history[child.id] ?? []), ...events] },
  };
}

function end(state: LinkState, linkId: string, day: IsoDate): { state: LinkState; outcome: LinkOutcome } {
  const child = state.linked.find((item) => item.id === linkId);
  if (!child) return { state, outcome: { kind: "none" } };
  const sharing = { ...state.sharing };
  delete sharing[linkId];
  return {
    state: {
      ...state,
      linked: state.linked.filter((item) => item.id !== linkId),
      ended: [{ id: child.id, name: child.name, ended: day }, ...state.ended],
      sharing,
      history: withEvent(state, linkId, { day, kind: "ended" }),
    },
    outcome: { kind: "done" },
  };
}

/**
 * One step of the sample linking service. `family.asOf` stands for today, so every sample date is
 * fixed. Returns the same state object when nothing changed.
 */
export function applyLinkAction(state: LinkState, action: LinkAction, family: SampleFamily): { state: LinkState; outcome: LinkOutcome } {
  const today = family.asOf;
  switch (action.type) {
    case "request": {
      if (addressProblem(action.address)) return { state, outcome: { kind: "none" } };
      const address = normalizeAddress(action.address);
      const waiting = state.pending.find((request) => request.address === address);
      if (waiting) return { state, outcome: { kind: "already-waiting", request: waiting } };
      // Whether a student uses the address, or is already linked to you, the answer is the same.
      const request: PendingRequest = { id: requestId(address), address, sent: today, label: action.label };
      return {
        state: { ...state, pending: [...state.pending, request], notAccepted: state.notAccepted.filter((item) => item.address !== address) },
        outcome: { kind: "sent", address },
      };
    }
    case "cancel": {
      if (!state.pending.some((request) => request.id === action.id)) return { state, outcome: { kind: "none" } };
      return { state: { ...state, pending: state.pending.filter((request) => request.id !== action.id) }, outcome: { kind: "done" } };
    }
    case "send-again": {
      const closed = state.notAccepted.find((request) => request.id === action.id);
      if (!closed) return { state, outcome: { kind: "none" } };
      return {
        state: {
          ...state,
          notAccepted: state.notAccepted.filter((request) => request.id !== action.id),
          pending: [...state.pending, { id: closed.id, address: closed.address, label: closed.label, sent: today }],
        },
        outcome: { kind: "sent", address: closed.address },
      };
    }
    case "dismiss": {
      if (!state.notAccepted.some((request) => request.id === action.id)) return { state, outcome: { kind: "none" } };
      return { state: { ...state, notAccepted: state.notAccepted.filter((request) => request.id !== action.id) }, outcome: { kind: "done" } };
    }
    case "code": {
      if (state.failedCodes >= PROTOTYPE_LIMITS.codeTries) return { state, outcome: { kind: "wait" } };
      const code = normalizeCode(action.code);
      const sample = family.codes.find((item) => item.code === code);
      const child = sample ? family.children.find((item) => item.id === sample.linkId) : undefined;
      if (!sample || !child || sample.state !== "valid" || state.usedCodes.includes(code)) {
        const failedCodes = state.failedCodes + 1;
        return { state: { ...state, failedCodes }, outcome: failedCodes >= PROTOTYPE_LIMITS.codeTries ? { kind: "wait" } : { kind: "code-failed" } };
      }
      const existing = state.linked.find((item) => item.id === child.id);
      if (existing) return { state, outcome: { kind: "already-linked", link: existing } };
      const next = link({ ...state, failedCodes: 0, usedCodes: [...state.usedCodes, code] }, child, action.label, today, [{ day: today, kind: "code" }]);
      return { state: next, outcome: { kind: "linked", link: next.linked[next.linked.length - 1]! } };
    }
    case "end":
    case "student-end":
      return end(state, action.linkId, today);
    case "student-accept": {
      const request = state.pending.find((item) => item.id === action.id);
      const child = request ? sampleStudentFor(state, family, request.id) : null;
      if (!request || !child) return { state, outcome: { kind: "none" } };
      const next = link({ ...state, pending: state.pending.filter((item) => item.id !== request.id) }, child, request.label, today, [
        { day: request.sent, kind: "requested" },
        { day: today, kind: "accepted" },
      ]);
      return { state: next, outcome: { kind: "linked", link: next.linked[next.linked.length - 1]! } };
    }
    case "student-decline":
    case "expire": {
      const request = state.pending.find((item) => item.id === action.id);
      if (!request) return { state, outcome: { kind: "none" } };
      return {
        // The day it closed dates its notification (1D.6); declined and expired still read the same (G15).
        state: { ...state, pending: state.pending.filter((item) => item.id !== request.id), notAccepted: [...state.notAccepted, { ...request, closed: today }] },
        outcome: { kind: "done" },
      };
    }
    case "student-share": {
      if (!state.linked.some((item) => item.id === action.linkId)) return { state, outcome: { kind: "none" } };
      // Only the approved categories, in their own order: a student can narrow the list, never add to it.
      const shared = ALL_CATEGORIES.filter((category) => action.shared.includes(category));
      const before = state.sharing[action.linkId] ?? ALL_CATEGORIES;
      if (before.length === shared.length && before.every((category) => shared.includes(category))) return { state, outcome: { kind: "none" } };
      return {
        state: { ...state, sharing: { ...state.sharing, [action.linkId]: shared }, history: withEvent(state, action.linkId, { day: today, kind: "sharing" }) },
        outcome: { kind: "done" },
      };
    }
  }
}

/** A link event in the guardian's words. Who ended a link is never said (G16). */
export function eventText(event: LinkEvent, name: string): string {
  switch (event.kind) {
    case "requested":
      return "You sent a request";
    case "accepted":
      return `${name} accepted`;
    case "code":
      return `You entered a link code ${name} made`;
    case "checkout":
      return `${name} added your email address when buying a Student Plan`;
    case "verified":
      return "You confirmed your email address and accepted";
    case "sharing":
      return `${name} changed what they share with you`;
    case "ended":
      return "Access ended";
  }
}
