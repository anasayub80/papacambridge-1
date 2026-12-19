import { formatDay } from "@/lib/calendar-date";
import { SHARE_CATEGORY_ORDER, type RelationshipEvent, type RelationshipLabel, type RelationshipOrigin, type ShareCategory } from "@/lib/guardian-links/contract";

/*
 * The student's words for their parents and guardians (Phase 1B.12B, approved 1B.12A §7.1–§7.2,
 * SG6): second person, short sentences, plain words. The five categories keep the guardian side's
 * ids and order (lib/guardian-links/contract.ts) and four of its labels; the fifth is written from
 * the student's side. Nothing here is a new category or permission.
 */

export interface StudentCategory {
  readonly id: ShareCategory;
  readonly label: string;
  readonly detail: string;
}

const CATEGORY_TEXT: Readonly<Record<ShareCategory, Omit<StudentCategory, "id">>> = {
  practice: { label: "Practice", detail: "How each topic is going, in the same words you see (like “Needs practice”), and how many questions you’ve marked." },
  results: { label: "Mock and test results", detail: "Your mock exam and practice test scores, with answer-key and self-marked marks kept apart." },
  completion: { label: "Course progress", detail: "Course lessons and topic videos you’ve watched, and topic notes you’ve completed." },
  days: { label: "Study days", detail: "Which days you studied each week. Never the time of day or how long." },
  finished: { label: "What you finished", detail: "Things you finished and the day: a mock, a set of questions, a video. Items from anything you don’t share stay out." },
};

/** The five categories, in their one order, in the student's words. */
export const STUDENT_CATEGORIES: readonly StudentCategory[] = SHARE_CATEGORY_ORDER.map((id) => ({ id, ...CATEGORY_TEXT[id] }));

/** Shown for every link while it is active, whatever the student chooses (`ALWAYS_SHOWN` on the guardian side). */
export const ALWAYS_SHARED: readonly string[] = ["Your name, exam board, level and subjects", "Your Student Plan: which plan, and when its access ends"];

/** What never reaches a parent or guardian (`NEVER_SHARED` on the guardian side, written in "your"). */
export const NEVER_SHARED: readonly string[] = [
  "Your answers, working, notes and highlights",
  "Your chats with the study assistant",
  "Your study plan, mistakes list and what you read or search",
  "Your own purchases, email address, sign-in and devices",
  "Any other parent or guardian linked to you",
];

export const PROTOTYPE_DEFAULT = "Prototype default";

/** "as your parent", "as your guardian". */
export function asYour(label: RelationshipLabel): string {
  return `as your ${label.toLowerCase()}`;
}

/** "Sees 5 of 5", or the categories by name when narrowed ("Sees Practice, Course progress"). */
export function sharedSummary(sharing: readonly ShareCategory[]): string {
  if (sharing.length === SHARE_CATEGORY_ORDER.length) return `Sees ${sharing.length} of ${SHARE_CATEGORY_ORDER.length}`;
  if (sharing.length === 0) return "Sees none of the five";
  return `Sees ${STUDENT_CATEGORIES.filter((category) => sharing.includes(category.id))
    .map((category) => category.label)
    .join(", ")}`;
}

/** "9 December 2026, 09:15": a code's time on the prototype's clock. */
export function stampText(stamp: string): string {
  return `${formatDay(stamp.slice(0, 10))}, ${stamp.slice(11, 16)}`;
}

/** How a link started, completing "Linked since 2 December 2026, …". */
export const ORIGIN_TEXT: Readonly<Record<RelationshipOrigin, string>> = {
  "guardian-request": "after their request",
  "student-code": "with your code",
  "checkout-invitation": "from your checkout",
};

/** One history event in the student's words. Who ended a link is never said (SG8). */
export function eventText(event: RelationshipEvent, name: string): string {
  switch (event.kind) {
    case "requested":
      return `${name} sent a request`;
    case "accepted":
      return "You accepted";
    case "code":
      return `${name} entered your code`;
    case "checkout":
      return "You added their email address when buying a Student Plan";
    case "verified":
      return `${name} confirmed their email address and accepted`;
    case "sharing":
      return `You changed what ${name} sees`;
    case "ended":
      return "Link ended";
    case "declined":
      return "Not accepted";
    case "expired":
      return "Expired";
    case "cancelled":
      return "Cancelled";
  }
}
