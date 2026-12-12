/**
 * Content lifecycle states for the admin prototype (Phase 1C.1; proposed in 1C.1A and approved by
 * the owner on 12 Dec 2026). A state belongs to one version of a resource: editing a published item
 * opens a new Draft version while the published one stays live, and an older published version
 * becomes Superseded (a system state nobody sets by hand). The transitions and their gates are
 * documented in BLUEPRINT §3; nothing here enforces them, and the full workflow is Phase 1C.8.
 */
export type ContentState = "draft" | "in-review" | "changes-requested" | "approved" | "published" | "archived" | "superseded";

export type StateTone = "neutral" | "accent" | "amber" | "green" | "muted";

export interface ContentStateInfo {
  readonly label: string;
  /** Colour family for the status label. Words always carry the meaning; colour only repeats it. */
  readonly tone: StateTone;
  /** A filled dot for live or waiting states, a ring for finished ones. */
  readonly mark: "dot" | "ring";
}

export const CONTENT_STATES: Readonly<Record<ContentState, ContentStateInfo>> = {
  draft: { label: "Draft", tone: "neutral", mark: "dot" },
  "in-review": { label: "In review", tone: "accent", mark: "dot" },
  "changes-requested": { label: "Changes requested", tone: "amber", mark: "dot" },
  approved: { label: "Approved", tone: "green", mark: "ring" },
  published: { label: "Published", tone: "green", mark: "dot" },
  archived: { label: "Archived", tone: "muted", mark: "ring" },
  superseded: { label: "Superseded", tone: "muted", mark: "ring" },
};

/** The order states sort in: the way a version moves through review. */
export const STATE_ORDER: readonly ContentState[] = ["draft", "in-review", "changes-requested", "approved", "published", "superseded", "archived"];
