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
 * notes, AI conversations or estimates, the study plan, mistakes, history or the student's purchases.
 * From 1D.3C (G25): the Student Plans the child holds (always shown) and only the purchases this
 * guardian made. From 1D.4: earlier weeks by day and activity kind, and course, video and topic note
 * completion as counts (a percentage only where a course's number of lessons is known). From 1D.5:
 * each mock and test attempt as its own result, with its marks by topic and source.
 */

/** Display labels chosen at linking (G9). They grant nothing: every link has the same scope. */
export type RelationshipLabel = "Parent" | "Guardian";

/** A guardian account: one per verified address, never two (owner decision, 16 Dec 2026). */
export interface GuardianIdentity {
  readonly name: string;
  readonly initials: string;
  /** The address the account signs in with, by a one-time code (no password). */
  readonly address: string;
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

/** A request that was declined or ran out of time: one neutral "Not accepted", never which (G15). */
export interface ClosedRequest {
  readonly id: string;
  readonly address: string;
  readonly sent: IsoDate;
  readonly label: RelationshipLabel;
  /** The day it stopped waiting, whichever way (1D.6: the day of its notification). */
  readonly closed?: IsoDate;
}

/**
 * The academic categories a student chooses to share with each guardian (G21, approved 16 Dec 2026).
 * They are the approved matrix's Shared and Summary rows (1D.1 §5), grouped as a student would pick
 * them; a student can only narrow them for one guardian. Nothing private is ever a category.
 */
export type ShareCategory = "practice" | "results" | "completion" | "days" | "finished";

/**
 * One event in a link's history, with its day (G19). The guardian sees their own link's events; who
 * ended a link is never said (G16). "checkout": the student typed this guardian's address when
 * buying a Student Plan (owner decision G25, 16 Dec 2026); "verified": the guardian then confirmed
 * the address with a one-time code and accepted.
 */
export type LinkEventKind = "requested" | "accepted" | "code" | "checkout" | "verified" | "sharing" | "ended";

export interface LinkEvent {
  readonly day: IsoDate;
  readonly kind: LinkEventKind;
}

/**
 * An invitation to the Parent / Guardian portal, made when a student paid for a Student Plan and
 * typed this address at checkout (owner decision G25, 16 Dec 2026): one per paid purchase, never for
 * a failed or cancelled one. The address alone opens nothing: its holder confirms it with a one-time
 * code, then accepts. `linkId` is the sample link it would make.
 */
export interface SampleInvitation {
  readonly token: string;
  readonly linkId: string;
  readonly address: string;
  readonly sent: IsoDate;
  readonly label: RelationshipLabel;
  readonly state: "open" | "expired" | "used";
}

/**
 * A one-time link code as the sample server knows it. A student makes it in their own account and
 * gives it to the guardian (G11). Expired and used codes answer exactly like a wrong one.
 */
export interface SampleLinkCode {
  readonly code: string;
  /** The sample link it would make. */
  readonly linkId: string;
  readonly state: "valid" | "expired" | "used";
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

/**
 * A course's lessons watched (a lesson counts once 90% of it has played, the 1B.6 rule), and how many
 * lessons the course has. `total` is null when the number of lessons isn't known: then only the count
 * is shown, never a percentage or a bar (1D.4).
 */
export interface CourseCompletion {
  readonly done: number;
  readonly total: number | null;
}

/**
 * Topic resources finished in a subject (1D.4, the "completion" category): topic videos watched (the
 * same 90% rule) and topic notes completed (every section read, or marked complete, the 1B.4 rule).
 * How many videos and notes the subject has is not known, so these are counts, never percentages.
 * Reading or watching is not proof of mastery.
 */
export interface ResourceCompletion {
  readonly videosWatched: number;
  /** Topic notes completed: a count only, never the notes themselves or the student's own notes. */
  readonly notesCompleted: number;
}

export interface SubjectRecord extends ChildSubject {
  readonly topics: readonly TopicEvidence[];
  /** Course lessons watched, when the student follows a course in this subject. */
  readonly course: CourseCompletion | null;
  /** Topic videos watched and topic notes completed (1D.4). Absent: none recorded. */
  readonly resources?: ResourceCompletion;
}

/**
 * Marks from one marking source in one result (the learner's sources: the answer key, and the
 * student's own marks against the mark scheme; AI estimates are never a source, 1B.8C).
 */
export interface Score {
  readonly earned: number;
  /** Marks available in the questions this source has marked so far. */
  readonly available: number;
  /**
   * Self-marked only (1D.5): marks of written answers the student hasn't marked yet, the learner's
   * "awaiting self-marking". Never counted as earned or lost; while any are left the source's marks
   * are "so far" and have no percentage.
   */
  readonly awaiting?: number;
}

/**
 * One topic of a result (1D.5, 1D.1 §5 "Total and by topic"): what happened in this attempt only, by
 * marking source. `questions` says how many questions the topic had, so a topic with too few to
 * judge is never shown on its own (and never reveals one question's mark). Never the questions,
 * answers or which ones were wrong.
 */
export interface ResultTopic {
  readonly name: string;
  readonly questions: number;
  readonly answerKey?: Score;
  readonly selfMarked?: Score;
}

/**
 * A mock exam or practice (custom) test result, one per attempt (1D.5). Attempts of the same mock or
 * test share `assessment`, an opaque id for what was sat; `version` is its content version. Two
 * attempts are compared only when both match and within one marking source (the learner's rule in
 * lib/assessment/results.ts `previousAttempt`).
 */
export interface ResultRecord {
  /** Opaque, made up: the result's address under the child's Results. */
  readonly id: string;
  readonly kind: "mock" | "test";
  readonly assessment: string;
  readonly version: string;
  /** "Paper 2 mock", "Custom test: Stoichiometry". */
  readonly title: string;
  readonly subject: string;
  readonly code: string;
  readonly day: IsoDate;
  /**
   * Set when the student doesn't share study days with this guardian: `day` is then the Monday of the result's
   * week, never the day itself, so a result can't show which days they studied (owner decision, 18 Dec 2026).
   */
  readonly weekOnly?: true;
  readonly timed: boolean;
  readonly answerKey?: Score;
  readonly selfMarked?: Score;
  /** By topic, in the syllabus order; absent where the result has no breakdown. */
  readonly topics?: readonly ResultTopic[];
}

export type ActivityKind = "mock" | "test" | "questions" | "mcq" | "video" | "note";

/** A completed item and its day. Never a time of day, a duration or a session (G22). */
export interface ActivityItem {
  readonly day: IsoDate;
  readonly kind: ActivityKind;
  readonly text: string;
  /** As `ResultRecord.weekOnly`: without study days, `day` is its week's Monday. */
  readonly weekOnly?: true;
}

/**
 * One earlier week as the server would summarise it (1D.4, G22): the days in it with any study and
 * how many activities of each kind were finished. Never a time of day, a duration, a session or a
 * title. Sample weeks are deterministic, labelled records in `sample-weeks.ts` (fixtures only); they
 * are never generated, and never read from a learner store.
 */
export interface EarlierWeek {
  /** Monday. */
  readonly start: IsoDate;
  readonly studied: readonly IsoDate[];
  /** Activities finished that week, by kind (absent kinds: none). */
  readonly finished: Readonly<Partial<Record<ActivityKind, number>>>;
}

export interface ChildRecord {
  /** The week shown as "this week" (Monday) and the days in it with any study. */
  readonly week: { readonly start: IsoDate; readonly studied: readonly IsoDate[] };
  /** Questions marked this week in MCQ and written practice, by marking source. */
  readonly marked: { readonly answerKey: number; readonly selfMarked: number };
  readonly subjects: readonly SubjectRecord[];
  /** Newest first. */
  readonly results: readonly ResultRecord[];
  /** This week's finished activities, newest first. */
  readonly activity: readonly ActivityItem[];
  /**
   * The first day study is recorded for this link (1D.4). Days before it have no data, which the
   * Activity page shows apart from days with no study. Absent: every day shown is recorded.
   */
  readonly since?: IsoDate;
  /** Earlier weeks, newest first, each the Monday before the last (1D.4). Absent: none available. */
  readonly earlier?: readonly EarlierWeek[];
}

/**
 * A Student Plan a linked child holds, as the always-shown category sends it (1D.1 §5 "Student Plan
 * held", G25): which plan, for which subject at which board and level, and its access. Never who
 * paid or what it cost: `purchaseRef` is set only on a plan this guardian bought, and names their own
 * purchase. A plan is for one subject at one board and level (owner, 16 Dec 2026).
 */
export interface ChildPlan {
  /** Opaque, made up. */
  readonly id: string;
  /** "go" | "plus" | "pro" | "ultra": `STUDENT_PLAN_TIERS` names it and lists its benefits. */
  readonly planId: string;
  /** "Mathematics 0580". */
  readonly subject: string;
  /** Its curriculum slug ("mathematics-0580"), as the plans configurator names subjects. */
  readonly subjectId: string;
  readonly status: "active" | "ended";
  /** The last day of access, where it is known. */
  readonly accessUntil: IsoDate | null;
  /** This guardian's own purchase of it; absent when anyone else bought it (who is never said). */
  readonly purchaseRef?: string;
}

/**
 * A Student Plan this guardian bought for a linked child: their own purchase and receipt (G25). The
 * purchaser (`purchaser`, the guardian's address) is kept apart from the student who holds the plan
 * (`linkId`) and from the plan itself (`choice`). `choice` is the plan checkout's own keys (board,
 * level, plan, zone, subject, answers, variants, products), so its lines and total come from the one
 * price calculation (`planQuote`), never from a figure typed here.
 */
export interface GuardianPurchase {
  readonly ref: string;
  readonly purchaser: string;
  readonly linkId: string;
  readonly day: IsoDate;
  /** The receipt went to the purchaser's address. */
  readonly receiptEmail: string;
  readonly choice: Readonly<Record<string, string>>;
}

/**
 * A sample academic update (1D.6; the event types are proposed, G26 open): a new mock or test result
 * for a linked child, as a server would hold it: an opaque id, the link and the result's id, never
 * its words or marks. The portal writes what the guardian reads only when they read it, from the
 * child's record scoped to what the student shares now (`components/parent/notifications.ts`), so a
 * result the student stops sharing, or a link that ends, leaves nothing behind. Notifications about
 * links, invitations and Student Plans come from the link state, the invitations and the guardian's
 * purchases themselves: there is no second copy to go stale.
 */
export interface ResultUpdate {
  readonly id: string;
  readonly linkId: string;
  readonly resultId: string;
}

export interface SampleFamily {
  /** Shown wherever the sample family is: it is made up. */
  readonly note: string;
  /** Shown under the sample's earlier weeks (1D.4): they are made up too. */
  readonly weeksNote: string;
  readonly guardian: GuardianIdentity;
  /** Every sample link; a reviewer scenario chooses which are active, pending or ended. */
  readonly children: readonly ChildLink[];
  readonly pending: PendingRequest;
  /** The sample student who answers `pending` in the reviewer's simulation of the student's side. */
  readonly pendingStudent: string;
  readonly notAccepted: ClosedRequest;
  /** Each sample link's history up to the day it was made. */
  readonly history: Readonly<Record<string, readonly LinkEvent[]>>;
  /** What one sample student shares in the "shares less" scenario: a narrower set than the default. */
  readonly sharesLess: { readonly linkId: string; readonly shared: readonly ShareCategory[] };
  readonly codes: readonly SampleLinkCode[];
  readonly invitations: readonly SampleInvitation[];
  /** Sample one-time sign-in codes: one that works and one that has run out of time. */
  readonly signInCodes: { readonly works: string; readonly expired: string };
  /** By link id. `null`: linked, with no study recorded yet. */
  readonly records: Readonly<Record<string, ChildRecord | null>>;
  /** The Student Plans each sample child holds, by link id (1D.3C). A child not listed holds none. */
  readonly plans: Readonly<Record<string, readonly ChildPlan[]>>;
  /** Student Plans sample guardians bought for their linked children (1D.3C): the guardians' own purchases, never a child's. */
  readonly guardianPurchases: readonly GuardianPurchase[];
  /** Sample academic updates (1D.6): a new result for a linked child, by id only. */
  readonly resultUpdates: readonly ResultUpdate[];
  /** Sample: the guardian has read every notification dated on or before this day (1D.6). */
  readonly notificationsReadUpTo: IsoDate;
  /** The sample's last day: "this week" ends here. */
  readonly asOf: IsoDate;
}
