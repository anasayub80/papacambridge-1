import type { IsoDate } from "@/lib/calendar-date";

/*
 * What the Parent / Guardian Portal prototype (Phase 1D.2) shows, as types only. Production would
 * send these as aggregated responses for the categories a link allows, after the server checks the
 * guardian session, an active link and the student's account (BLUEPRINT §6). Nothing here reads a
 * learner store: the prototype's only data is the synthetic family in `sample-family.ts`, loaded
 * behind the fixture guard (`components/parent/family.ts`).
 *
 * Only the approved visibility matrix (1D.1 §5, G20) appears: name, board, level and subjects; topic
 * practice categories and practice marked, by marking source; mock results by marking source; days
 * with study and completed items by day (no times, durations or live status, G22). Never answers,
 * notes, AI conversations or estimates, the study plan, mistakes, history or purchases.
 */

/** Display labels chosen at linking (G9). They grant nothing: every link has the same scope. */
export type RelationshipLabel = "Parent" | "Guardian";

export interface GuardianIdentity {
  readonly name: string;
  readonly initials: string;
}

export interface ChildSubject {
  readonly name: string;
  readonly code: string;
}

/**
 * A linked student as the guardian sees them. `id` is an opaque link id: never the student's account
 * id, email or name, so a URL reveals nothing and dies with the link (G1).
 */
export interface ChildLink {
  readonly id: string;
  /** The name the student chose. */
  readonly name: string;
  readonly board: string;
  readonly level: string;
  readonly subjects: readonly ChildSubject[];
  readonly label: RelationshipLabel;
  readonly linkedSince: IsoDate;
}

/** A request the student has not answered yet: the address the guardian typed, never a name (1D.1 §4). */
export interface PendingRequest {
  readonly id: string;
  readonly address: string;
  readonly sent: IsoDate;
  readonly label: RelationshipLabel;
}

/** A link that ended. The guardian is not told which side ended it (G16). */
export interface EndedLink {
  readonly id: string;
  readonly name: string;
  readonly ended: IsoDate;
}

/** Marks from one marking source. Answer-key and self-marked marks are never added together for display. */
export interface SourceMarks {
  readonly earned: number;
  readonly available: number;
  /** Distinct questions marked. */
  readonly questions: number;
}

export interface TopicEvidence {
  readonly name: string;
  readonly answerKey?: SourceMarks;
  readonly selfMarked?: SourceMarks;
}

export interface SubjectRecord extends ChildSubject {
  readonly topics: readonly TopicEvidence[];
  /** Course lessons watched (the 90% rule) of all lessons, when the student follows a course. */
  readonly course: { readonly done: number; readonly total: number } | null;
}

export interface Score {
  readonly earned: number;
  readonly available: number;
}

export interface ResultRecord {
  readonly id: string;
  readonly kind: "mock" | "test";
  /** "Paper 2 mock", "Custom test: Stoichiometry". */
  readonly title: string;
  readonly subject: string;
  readonly code: string;
  readonly day: IsoDate;
  readonly timed: boolean;
  readonly answerKey?: Score;
  readonly selfMarked?: Score;
  /** The earlier attempt of the same mock, compared within one marking source only. */
  readonly earlier?: { readonly day: IsoDate; readonly answerKey?: Score; readonly selfMarked?: Score };
}

export type ActivityKind = "mock" | "test" | "questions" | "mcq" | "video" | "note";

/** A completed item and its day. Never a time of day, a duration or a session (G22). */
export interface ActivityItem {
  readonly day: IsoDate;
  readonly kind: ActivityKind;
  readonly text: string;
}

export interface ChildRecord {
  /** The week shown as "this week" (Monday) and the days in it with any study. */
  readonly week: { readonly start: IsoDate; readonly studied: readonly IsoDate[] };
  /** Questions marked this week, by marking source. */
  readonly marked: { readonly answerKey: number; readonly selfMarked: number };
  readonly subjects: readonly SubjectRecord[];
  /** Newest first. */
  readonly results: readonly ResultRecord[];
  /** Newest first. */
  readonly activity: readonly ActivityItem[];
}

export interface SampleFamily {
  /** Shown wherever the sample family is: it is made up. */
  readonly note: string;
  readonly guardian: GuardianIdentity;
  /** Every sample link; a reviewer scenario chooses which are active, pending or ended. */
  readonly children: readonly ChildLink[];
  readonly pending: PendingRequest;
  /** By link id. `null`: linked, with no study recorded yet. */
  readonly records: Readonly<Record<string, ChildRecord | null>>;
  /** The sample's last day: "this week" ends here. */
  readonly asOf: IsoDate;
}
