import { createTabStore, useTabStore, type TabStore } from "@/lib/tab-store";
import {
  LINK_CODE_LENGTH,
  SHARE_CATEGORY_ORDER,
  type GuardianBook,
  type LinkCode,
  type Relationship,
  type RelationshipEvent,
} from "./contract";
import { isLinkCode, normalizeSharing } from "./lifecycle";

/*
 * The student's side of their links in the prototype (Phase 1B.12B, approved 1B.12A §9.1, PD4):
 * one book per demo account, by its owner id, kept in this browser tab (sessionStorage). A refresh
 * keeps it; closing the tab clears it. Nothing is sent, and the guardian portal never reads it.
 *
 * Every record is checked when it is read: a malformed record, a category that isn't one of the
 * five, or a record naming another account is dropped, so an old or edited value in the tab can
 * never show one account another's links. This is a prototype stand-in, not security: in
 * production the server owns these records and checks every read and write.
 */

export const GUARDIAN_LINKS_KEY = "pc_guardian_links_v1";

/** The reviewer's preview (development builds with fixtures only; ignored everywhere else). */
export interface GuardianLinksPreview {
  /** The sample scenario last chosen, if any. */
  readonly scenario: string | null;
  /** Every section as loaded, still loading (a slow source) or failed. */
  readonly sections: "ready" | "loading" | "error";
  /** The student's next action fails once, and changes nothing. */
  readonly failNext: boolean;
}

export const READY_PREVIEW: GuardianLinksPreview = { scenario: null, sections: "ready", failNext: false };

export interface StoredGuardianLinks {
  readonly books: Readonly<Record<string, GuardianBook>>;
  readonly preview: GuardianLinksPreview;
}

const EMPTY: StoredGuardianLinks = { books: {}, preview: READY_PREVIEW };
const MAX_BOOKS = 8;
const MAX_RECORDS = 60;
const MAX_CODES = 20;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const ADDRESS = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;
const PREFIX: Readonly<Record<Relationship["kind"], RegExp>> = { request: /^rq-[0-9a-z]{4,16}$/, invitation: /^iv-[0-9a-z]{4,16}$/, link: /^lk-[0-9a-z]{4,16}$/ };
const STATUSES: Readonly<Record<Relationship["kind"], readonly string[]>> = {
  request: ["waiting", "accepted", "declined", "expired", "cancelled"],
  invitation: ["waiting", "accepted", "declined", "expired", "cancelled"],
  link: ["linked", "ended"],
};
const ORIGINS = ["guardian-request", "student-code", "checkout-invitation"];
const EVENTS = ["requested", "accepted", "code", "checkout", "verified", "sharing", "ended", "declined", "expired", "cancelled"];
const CODE_STATES = ["valid", "used", "expired", "cancelled"];

type Loose = Record<string, unknown>;
const isObject = (value: unknown): value is Loose => typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown, max = 120): value is string => typeof value === "string" && value.length > 0 && value.length <= max;
const isDayOrNull = (value: unknown) => value === null || (typeof value === "string" && DAY.test(value));

function sharingOf(value: unknown) {
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string" && (SHARE_CATEGORY_ORDER as readonly string[]).includes(item))) return null;
  return normalizeSharing(value as Relationship["sharing"]);
}

function eventsOf(value: unknown): readonly RelationshipEvent[] | null {
  if (!Array.isArray(value) || value.length > 40) return null;
  const ok = value.every((item) => isObject(item) && typeof item.day === "string" && DAY.test(item.day) && EVENTS.includes(item.kind as string));
  return ok ? (value as RelationshipEvent[]) : null;
}

/** One record, if it is whole and belongs to this account; otherwise null. */
export function parseRelationship(value: unknown, owner: string): Relationship | null {
  if (!isObject(value)) return null;
  const kind = value.kind as Relationship["kind"];
  if (!(kind in PREFIX) || !isText(value.id, 24) || !PREFIX[kind].test(value.id)) return null;
  if (!STATUSES[kind].includes(value.status as string) || !ORIGINS.includes(value.origin as string)) return null;
  if (value.label !== "Parent" && value.label !== "Guardian") return null;
  const guardian = value.guardian;
  const student = value.student;
  if (!isObject(guardian) || !isText(guardian.key, 24) || !(guardian.name === null || isText(guardian.name, 60))) return null;
  if (!isText(guardian.address) || !ADDRESS.test(guardian.address)) return null;
  // A record naming another account is never shown to this one.
  if (!isObject(student) || student.key !== owner || !isText(student.name, 60)) return null;
  const sharing = sharingOf(value.sharing);
  const events = eventsOf(value.events);
  if (!sharing || !events) return null;
  if (typeof value.sent !== "string" || !DAY.test(value.sent) || !isDayOrNull(value.openUntil) || !isDayOrNull(value.closed)) return null;
  if (!(value.linkId === null || (isText(value.linkId, 24) && PREFIX.link.test(value.linkId)))) return null;
  if (!(value.orderRef === null || isText(value.orderRef, 40))) return null;
  return {
    id: value.id,
    kind,
    origin: value.origin as Relationship["origin"],
    status: value.status as Relationship["status"],
    label: value.label,
    guardian: { key: guardian.key, name: (guardian.name as string | null) ?? null, address: guardian.address },
    student: { key: owner, name: student.name },
    sharing,
    events,
    sent: value.sent as Relationship["sent"],
    openUntil: value.openUntil as Relationship["openUntil"],
    closed: value.closed as Relationship["closed"],
    linkId: value.linkId as string | null,
    orderRef: value.orderRef as string | null,
  };
}

export function parseCode(value: unknown): LinkCode | null {
  if (!isObject(value)) return null;
  if (typeof value.code !== "string" || value.code.length !== LINK_CODE_LENGTH || !isLinkCode(value.code)) return null;
  if (typeof value.made !== "string" || !STAMP.test(value.made) || typeof value.until !== "string" || !STAMP.test(value.until)) return null;
  if (!CODE_STATES.includes(value.state as string) || !isDayOrNull(value.closed)) return null;
  const sharing = sharingOf(value.sharing);
  if (!sharing) return null;
  const used = value.usedBy;
  if (!(used === null || (isObject(used) && isText(used.linkId, 24) && PREFIX.link.test(used.linkId) && isText(used.name)))) return null;
  return {
    code: value.code,
    made: value.made,
    until: value.until,
    sharing,
    state: value.state as LinkCode["state"],
    usedBy: used === null ? null : { linkId: used.linkId as string, name: used.name as string },
    closed: value.closed as LinkCode["closed"],
  };
}

export function parseBook(value: unknown, owner: string): GuardianBook | null {
  if (!isObject(value) || !Array.isArray(value.relationships) || !Array.isArray(value.codes)) return null;
  const relationships = value.relationships.slice(0, MAX_RECORDS).map((item) => parseRelationship(item, owner)).filter((item): item is Relationship => item !== null);
  const ids = new Set<string>();
  const unique = relationships.filter((item) => !ids.has(item.id) && ids.add(item.id));
  const codes = value.codes.slice(-MAX_CODES).map(parseCode).filter((item): item is LinkCode => item !== null);
  return { relationships: unique, codes };
}

function parsePreview(value: unknown): GuardianLinksPreview {
  if (!isObject(value)) return READY_PREVIEW;
  const sections = value.sections === "loading" || value.sections === "error" ? value.sections : "ready";
  return { scenario: isText(value.scenario, 40) ? value.scenario : null, sections, failNext: value.failNext === true };
}

export function parseStoredLinks(raw: string): StoredGuardianLinks {
  if (!raw) return EMPTY;
  try {
    const value = JSON.parse(raw) as unknown;
    if (!isObject(value) || !isObject(value.books)) return EMPTY;
    const books: Record<string, GuardianBook> = {};
    for (const [owner, book] of Object.entries(value.books).slice(0, MAX_BOOKS)) {
      if (!isText(owner, 40)) continue;
      const parsed = parseBook(book, owner);
      if (parsed) books[owner] = parsed;
    }
    return { books, preview: parsePreview(value.preview) };
  } catch {
    return EMPTY;
  }
}

let store: TabStore<StoredGuardianLinks> | null = null;

/** Made on first use, so a build that never shows the section never creates it. */
export function guardianLinksStore(): TabStore<StoredGuardianLinks> {
  store ??= createTabStore<StoredGuardianLinks>(GUARDIAN_LINKS_KEY, parseStoredLinks, (value) =>
    Object.keys(value.books).length || value.preview.scenario || value.preview.sections !== "ready" || value.preview.failNext ? JSON.stringify(value) : null,
  );
  return store;
}

export function useStoredGuardianLinks(): StoredGuardianLinks {
  return useTabStore(guardianLinksStore(), parseStoredLinks);
}

/** Saves one account's book; every other account's stays exactly as it was. */
export function saveBook(owner: string, book: GuardianBook): void {
  guardianLinksStore().update((current) => {
    const others = Object.fromEntries(Object.entries(current.books).filter(([key]) => key !== owner).slice(-(MAX_BOOKS - 1)));
    return { ...current, books: { ...others, [owner]: book } };
  });
}

export function savePreview(change: Partial<GuardianLinksPreview>): void {
  guardianLinksStore().update((current) => ({ ...current, preview: { ...current.preview, ...change } }));
}
