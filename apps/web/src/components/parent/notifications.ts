import type { ChildLink, SampleFamily, SampleInvitation } from "@/data/parent/model";
import { addDays, compareDates, formatDay, type IsoDate } from "@/lib/calendar-date";
import type { CheckoutInvitation } from "@/lib/guardian-invitation";
import { invitationChild, invitationOpenUntil, invitationStatus } from "./accounts";
import { normalizeAddress, type LinkState } from "./links";
import { childHref, childPageHref, getAccountDestination, invitationHref, resultHref } from "./nav-config";
import { planTitle } from "./plans";
import { hiddenFor, scopeRecord, sharedFor } from "./sharing";

/*
 * The guardian's notifications (Phase 1D.6, S16): one typed model, built when the guardian reads
 * them from the same link state and the same sharing scope as every other page. Nothing here is
 * stored as words: a notification's title, text, child and address are written at read time from
 * what this guardian may see now, so:
 * - a link that ends takes every notification about that child with it (only "Access ended",
 *   which never says who ended it, G16, stays, pointing to Children);
 * - a category the student stops sharing takes its notifications with it (a result update needs
 *   the "results" category and the result itself in the scoped record);
 * - unread counts, titles, labels and addresses are counted and written after that scoping, so
 *   nothing restricted can show in any of them;
 * - another guardian is never named, and nothing reports times, activity, inactivity or presence.
 *
 * In-app only (G26, approved for the prototype). The event types below are proposed prototype
 * examples, not approved notification policy: which events notify, how often, by which channel and
 * how long they are kept are open owner decisions (G26), recorded in PRODUCT and the 1D.6 report.
 */

export type NotificationKind =
  /** An open invitation to the guardian's own address (1D.3B), not yet answered. */
  | "invitation"
  /** A child accepted this guardian's request (from the link's history). */
  | "request-accepted"
  /** A request was declined or ran out of time: one neutral wording (G15). */
  | "request-not-accepted"
  /** A child changed what they share with this guardian (G21), never which category. */
  | "sharing-changed"
  /** A link ended, by either side, never which (G16). */
  | "access-ended"
  /** A Student Plan this guardian bought for a linked child (G25): their own purchase only. */
  | "plan-purchase"
  /** A new mock or practice test result, from a child who shares results with this guardian. */
  | "new-result";

/** What a guardian can turn on or off (S19): each kind belongs to one group. */
export type NotificationGroup = "links" | "plans" | "results";

export const NOTIFICATION_GROUPS: readonly { readonly id: NotificationGroup; readonly label: string; readonly detail: string }[] = [
  {
    id: "links",
    label: "Links and invitations",
    detail: "An invitation to your email address, a child accepting your request, a request not accepted, a child changing what they share, and access ending",
  },
  { id: "plans", label: "Student Plans", detail: "A Student Plan you buy for a linked child" },
  { id: "results", label: "New results", detail: "A new mock exam or practice test result, only from a child who shares results with you" },
];

const GROUP_OF: Readonly<Record<NotificationKind, NotificationGroup>> = {
  invitation: "links",
  "request-accepted": "links",
  "request-not-accepted": "links",
  "sharing-changed": "links",
  "access-ended": "links",
  "plan-purchase": "plans",
  "new-result": "results",
};

export function groupOf(kind: NotificationKind): NotificationGroup {
  return GROUP_OF[kind];
}

/** Which groups the guardian wants (prototype defaults: every group on, G26). */
export type NotificationPreferences = Readonly<Record<NotificationGroup, boolean>>;

export const DEFAULT_PREFERENCES: NotificationPreferences = { links: true, plans: true, results: true };

export interface GuardianNotification {
  /** Opaque: never a link id, address, name or token. */
  readonly id: string;
  /**
   * The events it stands for, marked read together: itself, or every change a child made to what they share on
   * one day (owner decision on PQA-010, 18 Dec 2026: one row per child per day, never how many changes).
   */
  readonly covers: readonly string[];
  readonly kind: NotificationKind;
  readonly group: NotificationGroup;
  readonly day: IsoDate;
  readonly title: string;
  readonly body: string;
  /** A purchase reference, shown after the body and never broken across lines (1D.7 PQA-011). */
  readonly reference?: string;
  /** Where it opens: a page this guardian may open now, and nothing more. */
  readonly href: string;
  /** The linked child it is about, while the link is active; null for a request, an invitation or an ended link. */
  readonly child: Pick<ChildLink, "id" | "name" | "board" | "level"> | null;
  readonly read: boolean;
}

/** What the notifications are read from: the guardian's view of their links, as every page reads it. */
export interface NotificationSources {
  readonly links: LinkState;
  /** The guardian's own address now: invitations go to an address. */
  readonly address: string;
  /** The account's own key (the address it was made with): purchases belong to the account. */
  readonly account: string;
  readonly family: SampleFamily;
  /** Invitations a demo Student Plan checkout made in this tab (lib/guardian-invitation.ts). */
  readonly checkout?: readonly CheckoutInvitation[];
  /** Invitations answered in this tab. */
  readonly closedInvitations?: Readonly<Record<string, "used" | "declined">>;
  /** Notifications marked read in this tab. */
  readonly readIds?: ReadonlySet<string>;
  readonly preferences?: NotificationPreferences;
}

/** A short opaque id (FNV-1a): the same input always gives the same id, and it can't be read back. */
export function opaqueId(key: string): string {
  let hash = 0x811c9dc5;
  for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193) >>> 0;
  return `nt-${hash.toString(16).padStart(8, "0").slice(0, 6)}`;
}

/** Same-day order: what changed about a link first, then invitations, results and purchases. */
const KIND_ORDER: readonly NotificationKind[] = ["access-ended", "request-accepted", "sharing-changed", "request-not-accepted", "invitation", "new-result", "plan-purchase"];

function childOf(link: ChildLink): GuardianNotification["child"] {
  return { id: link.id, name: link.name, board: link.board, level: link.level };
}

/** Open invitations to this address whose child isn't already linked (with the expired ones, for Children). */
export function invitationsTo(
  family: SampleFamily,
  address: string,
  links: Pick<LinkState, "linked">,
  closed: Readonly<Record<string, "used" | "declined">> = {},
  checkout: readonly CheckoutInvitation[] = [],
): { readonly invitation: SampleInvitation; readonly status: "open" | "expired"; readonly openUntil: IsoDate }[] {
  const mine = normalizeAddress(address);
  const tokens = [...family.invitations.map((item) => item.token), ...checkout.map((item) => item.token)];
  const out: { invitation: SampleInvitation; status: "open" | "expired"; openUntil: IsoDate }[] = [];
  for (const token of [...new Set(tokens)]) {
    const found = invitationStatus(family, token, closed, checkout);
    if (!found.invitation || normalizeAddress(found.invitation.address) !== mine) continue;
    if (found.status !== "open" && found.status !== "expired") continue;
    const child = invitationChild(family, found.invitation, checkout);
    if (child && links.linked.some((item) => item.id === child.id)) continue;
    out.push({ invitation: found.invitation, status: found.status, openUntil: invitationOpenUntil(found.invitation.sent) });
  }
  return out.sort((a, b) => compareDates(b.invitation.sent, a.invitation.sent));
}

/**
 * Every notification this guardian may see now, newest first. Scoped here, before anything is
 * counted or written: an ended or unknown link, a category not shared, a result not in the scoped
 * record or a group turned off leaves nothing behind.
 */
export function guardianNotifications(sources: NotificationSources): GuardianNotification[] {
  const { links, family } = sources;
  const readIds = sources.readIds ?? new Set<string>();
  const preferences = sources.preferences ?? DEFAULT_PREFERENCES;
  /** `who`: the child a row is about, for ordering a day's rows child by child; never shown. */
  const out: (Omit<GuardianNotification, "group" | "read" | "covers"> & { covers?: string[]; who?: string })[] = [];
  const children = getAccountDestination("children").href;

  // Links: from each active link's own history (the access page's), never a second record.
  for (const link of links.linked) {
    // A child's changes to what they share on one day are one row (PQA-010): it says they changed it, never how often.
    const sharingDays = new Map<string, string[]>();
    (links.history[link.id] ?? []).forEach((event, index) => {
      const id = opaqueId(`history|${link.id}|${index}|${event.kind}`);
      if (event.kind === "accepted") {
        out.push({ id, kind: "request-accepted", day: event.day, title: `${link.name} accepted your request`, body: `You can now see what ${link.name} chooses to share with you.`, href: childHref(link.id), child: childOf(link) });
      } else if (event.kind === "sharing") {
        const same = sharingDays.get(event.day);
        if (same) {
          same.push(id);
          return;
        }
        const covers = [id];
        sharingDays.set(event.day, covers);
        out.push({
          id: opaqueId(`sharing|${link.id}|${event.day}`),
          covers,
          kind: "sharing-changed",
          day: event.day,
          title: `${link.name} changed what they share with you`,
          body: `See what you can see now. Only ${link.name} can change it.`,
          href: childPageHref(link.id, "access"),
          child: childOf(link),
        });
      }
    });
  }
  // An ended link: one neutral line, the same whoever ended it (G16), pointing to Children, never to the child.
  for (const ended of links.ended) {
    out.push({
      id: opaqueId(`ended|${ended.id}|${ended.ended}`),
      kind: "access-ended",
      day: ended.ended,
      title: `Access to ${ended.name}’s information ended`,
      body: "This happens when either of you ends the link. Their information no longer shows here.",
      href: children,
      child: null,
      who: ended.name,
    });
  }
  // A request not accepted: the address the guardian typed, never a name (G15).
  for (const request of links.notAccepted) {
    const day = request.closed ?? request.sent;
    out.push({
      id: opaqueId(`closed|${request.id}|${day}`),
      kind: "request-not-accepted",
      day,
      title: `Your request to ${request.address} wasn’t accepted`,
      body: "It was declined or ran out of time. You can send it again from Children.",
      href: children,
      child: null,
    });
  }
  // An invitation to this guardian's own address: the student isn't named until the guardian opens it (1D.3B).
  for (const { invitation, status } of invitationsTo(family, sources.address, links, sources.closedInvitations, sources.checkout)) {
    if (status !== "open") continue;
    out.push({
      id: opaqueId(`invitation|${invitation.token}`),
      kind: "invitation",
      day: invitation.sent,
      title: "You’ve been invited to link a child",
      body: "A PapaCambridge student added your email address when they bought a Student Plan. Open the invitation to see who it is.",
      href: invitationHref(invitation.token),
      child: null,
    });
  }
  // Student Plans: this guardian's own purchases for a child they're still linked to (G25); never who else paid, or a price.
  for (const purchase of family.guardianPurchases) {
    if (normalizeAddress(purchase.purchaser) !== normalizeAddress(sources.account)) continue;
    const link = links.linked.find((item) => item.id === purchase.linkId);
    if (!link) continue;
    const plan = (family.plans[link.id] ?? []).find((item) => item.purchaseRef === purchase.ref);
    out.push({
      id: opaqueId(`purchase|${purchase.ref}`),
      kind: "plan-purchase",
      day: purchase.day,
      title: `Your Student Plan purchase for ${link.name}`,
      body: plan ? planTitle(plan) : "Student Plan",
      reference: purchase.ref,
      href: childPageHref(link.id, "plan"),
      child: childOf(link),
    });
  }
  // New results: only through an active link, only when results are shared, and only if the result is in the scoped record.
  for (const update of family.resultUpdates) {
    const link = links.linked.find((item) => item.id === update.linkId);
    if (!link) continue;
    const record = scopeRecord(family.records[link.id] ?? null, hiddenFor(sharedFor(links.sharing, link.id)));
    const result = record?.results.find((item) => item.id === update.resultId);
    if (!result) continue;
    // Without study days the result carries its week only, and is told once that week is over, so the day the
    // notification arrives can't show which day they studied (owner decision, 18 Dec 2026). Not yet: nothing.
    const day = result.weekOnly ? addDays(result.day, 7) : result.day;
    if (result.weekOnly && compareDates(day, family.asOf) > 0) continue;
    out.push({
      id: update.id,
      kind: "new-result",
      day,
      // The subject in the title keeps each link's name distinct when one child has two new results.
      title: `${link.name} has a new ${result.kind === "mock" ? "mock exam" : "practice test"} result in ${result.subject}`,
      body: `${result.subject} ${result.code} · ${result.title}${result.weekOnly ? `, in the week of ${formatDay(result.day)}` : ""}`,
      href: resultHref(link.id, result.id),
      child: childOf(link),
    });
  }

  // A day's rows child by child (PQA-010: clear child context), rows about no child (an invitation, a request) last.
  const whoOf = (item: (typeof out)[number]) => item.child?.name ?? item.who ?? null;
  const byChild = (a: (typeof out)[number], b: (typeof out)[number]) => {
    const [x, y] = [whoOf(a), whoOf(b)];
    return x === y ? 0 : x === null ? 1 : y === null ? -1 : x.localeCompare(y);
  };
  return out
    .filter((item) => preferences[groupOf(item.kind)])
    .sort((a, b) => compareDates(b.day, a.day) || byChild(a, b) || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.title.localeCompare(b.title))
    .map((row) => {
      const { covers, ...item } = row;
      delete item.who;
      const all = covers ?? [item.id];
      return { ...item, covers: all, group: groupOf(item.kind), read: all.every((id) => readIds.has(id)) || compareDates(item.day, family.notificationsReadUpTo) <= 0 };
    });
}

export function unreadCount(items: readonly GuardianNotification[]): number {
  return items.filter((item) => !item.read).length;
}

/** Notifications grouped under their day, newest day first (the list is already in that order). */
export function byDay(items: readonly GuardianNotification[]): { readonly day: IsoDate; readonly items: readonly GuardianNotification[] }[] {
  const days: { day: IsoDate; items: GuardianNotification[] }[] = [];
  for (const item of items) {
    const last = days[days.length - 1];
    if (last && last.day === item.day) last.items.push(item);
    else days.push({ day: item.day, items: [item] });
  }
  return days;
}

/** The bell's name: the count is the scoped unread count, never more. */
export function bellLabel(unread: number | null): string {
  if (unread === null) return "Notifications";
  return unread === 0 ? "Notifications, none unread" : `Notifications, ${unread} unread`;
}

/** Filters on the notification centre: all or unread, and one active child or all. */
export type NotificationShow = "all" | "unread";

export interface NotificationFilter {
  readonly show: NotificationShow;
  /** A linked child's id, or "all". */
  readonly child: string;
}

/** The filter from the address. An unknown, ended or foreign child reads as "all": it never narrows to nothing. */
export function notificationFilterFrom(params: Pick<URLSearchParams, "get">, children: readonly Pick<ChildLink, "id">[]): NotificationFilter {
  const show = params.get("show") === "unread" ? "unread" : "all";
  const wanted = params.get("child");
  return { show, child: wanted && children.some((child) => child.id === wanted) ? wanted : "all" };
}

export function applyNotificationFilter(items: readonly GuardianNotification[], filter: NotificationFilter): GuardianNotification[] {
  return items.filter((item) => (filter.show === "all" || !item.read) && (filter.child === "all" || item.child?.id === filter.child));
}
