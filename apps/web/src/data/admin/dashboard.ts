import { CONTENT_KINDS, isQuestion, type AdminReviewItem } from "./review-items";
import { filterQueue, needsCheck, queueHref, DEFAULT_FILTERS, type QueueFilters } from "./review-queue";
import type { StaffRoleId } from "./roles";

/*
 * The admin dashboard's three sections (Phase 1C.1C), derived from the sample review items: no
 * revenue, growth, conversion or sales figures, and no counts of anything real. Each queue's count
 * uses the same filter as the list it opens, so the two always agree.
 */

export type QueueIcon = "questions" | "key" | "changes" | "ready" | "drafts" | "documents" | "videos" | "rights";

export interface AttentionQueue {
  readonly id: string;
  readonly icon: QueueIcon;
  readonly title: string;
  readonly why: string;
  readonly count: number;
  readonly href: string;
}

interface QueueDef {
  readonly id: string;
  readonly icon: QueueIcon;
  readonly title: string;
  readonly why: string;
  readonly filters: Partial<QueueFilters>;
  readonly roles: readonly StaffRoleId[];
}

const QUEUES: readonly QueueDef[] = [
  { id: "questions", icon: "questions", title: "Questions awaiting review", why: "Written questions and MCQs sent by editors", filters: { tab: "review", type: "questions" }, roles: ["owner", "reviewer"] },
  { id: "key", icon: "key", title: "Answer keys awaiting a second check", why: "Keys and mark schemes nobody else has verified yet", filters: { tab: "all", check: "key" }, roles: ["owner", "reviewer"] },
  { id: "ready", icon: "ready", title: "Approved, ready to publish", why: "Reviewed and waiting for someone to publish", filters: { tab: "ready" }, roles: ["reviewer"] },
  { id: "changes", icon: "changes", title: "Changes requested", why: "Reviewers asked for edits before approval", filters: { tab: "changes" }, roles: ["editor"] },
  { id: "drafts", icon: "drafts", title: "Draft content", why: "Started, not yet sent for review", filters: { tab: "drafts" }, roles: ["owner", "editor"] },
  { id: "documents", icon: "documents", title: "Documents missing metadata", why: "Session, component or variant not set", filters: { tab: "all", check: "metadata" }, roles: ["owner", "editor"] },
  { id: "videos", icon: "videos", title: "Videos without chapter mapping", why: "Chapters not linked to questions, topics or notes", filters: { tab: "all", check: "chapters" }, roles: ["owner", "editor"] },
  { id: "rights", icon: "rights", title: "Content-rights records unresolved", why: "Approval stays blocked until rights are cleared", filters: { tab: "all", check: "rights" }, roles: ["owner", "reviewer"] },
];

/** The queues a role would work from, with their counts. Support and commerce have none until 1C.9. */
export function attentionQueues(items: readonly AdminReviewItem[], role: StaffRoleId): AttentionQueue[] {
  return QUEUES.filter((queue) => queue.roles.includes(role)).map((queue) => ({
    id: queue.id,
    icon: queue.icon,
    title: queue.title,
    why: queue.why,
    count: filterQueue(items, { ...DEFAULT_FILTERS, ...queue.filters }).length,
    href: queueHref(queue.filters),
  }));
}

export type QuickActionIcon = "paper" | "question" | "note" | "video" | "review" | "history" | "student" | "order" | "plan";

export interface QuickAction {
  readonly label: string;
  readonly icon: QuickActionIcon;
  /** Opens this page when the action works today. */
  readonly href?: string;
  /** Otherwise: the phase that builds it (an honest "not built yet" dialog). */
  readonly phase?: string;
}

/** At most four, by role: the most frequent work, not every action there is. */
export function quickActions(role: StaffRoleId, items: readonly AdminReviewItem[]): QuickAction[] {
  if (role === "owner" || role === "editor") {
    return [
      { label: "Add past paper", icon: "paper", phase: "1C.3" },
      { label: "Create question", icon: "question", phase: "1C.4" },
      { label: "Create revision note", icon: "note", phase: "1C.5" },
      { label: "Add video", icon: "video", phase: "1C.6" },
    ];
  }
  if (role === "reviewer") {
    const next = filterQueue(items, { ...DEFAULT_FILTERS, tab: "review" })[0];
    return [
      { label: "Review the next item", icon: "review", href: queueHref({ tab: "review" }, next?.id) },
      { label: "Publishing history", icon: "history", phase: "1C.8" },
    ];
  }
  if (role === "support") {
    return [
      { label: "Find a student", icon: "student", phase: "1C.9" },
      { label: "Look up an order", icon: "order", phase: "1C.9" },
    ];
  }
  return [
    { label: "Draft a plan change", icon: "plan", phase: "1C.9" },
    { label: "Look up an order", icon: "order", phase: "1C.9" },
  ];
}

export interface ActivityEntry {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly action: string;
  readonly state: AdminReviewItem["state"];
  readonly updated: string;
  readonly by: string;
}

const ACTION: Readonly<Record<AdminReviewItem["state"], string>> = {
  draft: "Draft saved",
  "in-review": "Sent for review",
  "changes-requested": "Changes requested",
  approved: "Approved",
  published: "Published",
  archived: "Archived",
  superseded: "Replaced by a newer version",
};

/** The latest sample changes to content, newest first. */
export function recentActivity(items: readonly AdminReviewItem[], limit = 7): ActivityEntry[] {
  return [...items]
    .sort((a, b) => (a.updated < b.updated ? 1 : a.updated > b.updated ? -1 : a.id.localeCompare(b.id)))
    .slice(0, limit)
    .map((item) => ({
      id: item.id,
      title: item.title,
      detail: `${CONTENT_KINDS[item.kind].label} · ${item.subject}`,
      action: ACTION[item.state],
      state: item.state,
      updated: item.updated,
      by: item.state === "changes-requested" || item.state === "approved" || item.state === "published" ? "Sample reviewer" : item.editor,
    }));
}

/** Questions whose key is unchecked, for the detail panel's warning. */
export const keyUnchecked = (item: AdminReviewItem): boolean => isQuestion(item.kind) && needsCheck(item, "key");
