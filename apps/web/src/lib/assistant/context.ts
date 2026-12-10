/*
 * The study assistant's educational context (Phase 1B.7). One typed model for every surface that
 * can open the assistant: what the student is studying, by the stable ids the rest of the product
 * already uses (syllabus topic and subtopic ids, note section ids, past-paper slugs, MCQ and
 * topical question ids, video and chapter ids, course and lesson ids), the study mode, and what
 * help that mode allows. Pure and small: no fixtures, so every surface can build one cheaply.
 *
 * What a future server would receive is `requestPayload()`: ids and the one action, never names,
 * the student's account, conversation history, whole documents or other learning records. The
 * server must look every id up itself and re-check access and the study mode (BLUEPRINT §3): the
 * browser is never trusted to say that an exam is over or that a student has Pro.
 */

/** What the assistant is helping with (the brief's context types). */
export type StudyContextKind =
  | "subject"
  | "topic"
  | "subtopic"
  | "note"
  | "note-section"
  | "paper"
  | "paper-document"
  | "mcq"
  | "topic-question"
  | "written-answer"
  | "video"
  | "video-chapter"
  | "course-lesson"
  | "mock-review";

/**
 * How the student is studying. "exam" is an active timed attempt (MCQ exam mode today, mock exams
 * later): no assistance at all. "review" is after submission or marking.
 */
export type StudyMode = "reading" | "watching" | "practice" | "review" | "exam";

/** Kinds of help, each allowed or not by the mode (`capabilitiesFor`). */
export type AssistCapability = "explain" | "hint" | "guide" | "mistake" | "mark" | "summarize" | "related";

/** The ids of what is open. Every field is optional except the subject; null when not relevant. */
export interface StudyContextRef {
  /** "caie/igcse/physics-0625": board, qualification and subject in one key. */
  readonly subjectKey: string;
  readonly syllabusVersion: string | null;
  readonly topicId: string | null;
  readonly subtopicId: string | null;
  /** The resource that is open, with its content version. */
  readonly resource: {
    /** "assessment": a submitted mock exam or custom test under review (1B.8), by its definition id. */
    readonly type: "note" | "paper" | "mcq-paper" | "question-set" | "assessment" | "video" | "course";
    readonly id: string;
    readonly version: string | null;
  } | null;
  /** MCQ id ("…/2025-mj-22#3") or topical question id ("tq:physics.motion:02"). */
  readonly questionId: string | null;
  /** One part of a written question ("a", "b-i"). */
  readonly partId: string | null;
  /** The revision note section in focus. */
  readonly noteSection: string | null;
  /** The document open in the reader ("qp", "ms"). */
  readonly document: string | null;
  /** Videos that relate to what is open (a lesson's video, a question's solution video). */
  readonly videos: readonly { readonly id: string; readonly chapterId: string | null }[];
  readonly lesson: { readonly course: string; readonly lesson: string } | null;
}

export interface StudyContext {
  readonly kind: StudyContextKind;
  /** One conversation per key: ids only (`contextKey`). */
  readonly key: string;
  readonly ref: StudyContextRef;
  readonly mode: StudyMode;
  readonly capabilities: readonly AssistCapability[];
  /** What the context bar shows: "Motion · Acceleration", "Question 3 · Paper 22". */
  readonly title: string;
  readonly detail: string | null;
  /** A limitation the student should know first ("The sample PDF doesn't contain these questions"). */
  readonly limitation?: string;
}

/* ---------- Modes and capabilities ---------- */

const MODE_CAPABILITIES: Readonly<Record<StudyMode, readonly AssistCapability[]>> = {
  reading: ["explain", "summarize", "related", "guide"],
  watching: ["explain", "summarize", "related"],
  // Before an answer is checked: hints and guided steps, never the answer or a mark.
  practice: ["explain", "hint", "guide", "related"],
  // After submission or marking: explanations of mistakes and answer feedback.
  review: ["explain", "mistake", "mark", "related", "summarize"],
  // An active exam attempt: nothing. Fail closed.
  exam: [],
};

/** What help a mode allows. An unknown mode allows nothing. */
export function capabilitiesFor(mode: StudyMode): readonly AssistCapability[] {
  return MODE_CAPABILITIES[mode] ?? [];
}

/** Whether the assistant may appear at all (it is hidden, not locked, during an exam). */
export function assistantAllowed(context: Pick<StudyContext, "mode" | "capabilities"> | null): boolean {
  return Boolean(context && context.mode !== "exam" && context.capabilities.length > 0);
}

/* ---------- Building contexts ---------- */

const EMPTY_REF: Omit<StudyContextRef, "subjectKey"> = {
  syllabusVersion: null,
  topicId: null,
  subtopicId: null,
  resource: null,
  questionId: null,
  partId: null,
  noteSection: null,
  document: null,
  videos: [],
  lesson: null,
};

/** A conversation key from the ids that decide what a conversation is about. */
export function contextKey(kind: StudyContextKind, ref: StudyContextRef): string {
  const parts = [
    kind,
    ref.subjectKey,
    ref.resource ? `${ref.resource.type}:${ref.resource.id}` : null,
    ref.questionId ? `q:${ref.questionId}` : null,
    ref.partId ? `part:${ref.partId}` : null,
    ref.noteSection ? `section:${ref.noteSection}` : null,
    ref.lesson ? `lesson:${ref.lesson.course}/${ref.lesson.lesson}` : null,
    !ref.resource && ref.topicId ? `topic:${ref.topicId}` : null,
  ];
  return parts.filter(Boolean).join("|");
}

export function studyContext(input: {
  kind: StudyContextKind;
  mode: StudyMode;
  title: string;
  detail?: string | null;
  limitation?: string;
  ref: Partial<StudyContextRef> & { subjectKey: string };
}): StudyContext {
  const ref: StudyContextRef = { ...EMPTY_REF, ...input.ref };
  return {
    kind: input.kind,
    key: contextKey(input.kind, ref),
    ref,
    mode: input.mode,
    capabilities: capabilitiesFor(input.mode),
    title: input.title,
    detail: input.detail ?? null,
    ...(input.limitation ? { limitation: input.limitation } : {}),
  };
}

/** "caie/igcse/physics-0625" → its parts. */
export function splitSubjectKey(subjectKey: string): { board: string; qualification: string; subject: string } {
  const [board = "", qualification = "", subject = ""] = subjectKey.split("/");
  return { board, qualification, subject };
}

/* ---------- What a future server would receive ---------- */

/**
 * The request a server adapter would send for one action: the ids of the context, the action and,
 * only for marking or explaining a submitted answer, that one response. Never the student's name,
 * email, owner id, other answers, the conversation or learning history. Built here so tests can
 * check it stays that small; the prototype sends it nowhere.
 */
export function requestPayload(
  context: StudyContext,
  action: string,
  extra: { readonly response?: { readonly choice?: string; readonly text?: string } ; readonly hintLevel?: number } = {},
) {
  const { ref } = context;
  const { board, qualification } = splitSubjectKey(ref.subjectKey);
  const sendsResponse = action === "mark" || action === "explain-mistake";
  return {
    action,
    mode: context.mode,
    board,
    qualification,
    subjectKey: ref.subjectKey,
    syllabusVersion: ref.syllabusVersion,
    topicId: ref.topicId,
    subtopicId: ref.subtopicId,
    resource: ref.resource,
    questionId: ref.questionId,
    partId: ref.partId,
    noteSection: ref.noteSection,
    document: ref.document,
    videos: ref.videos,
    lesson: ref.lesson,
    ...(extra.hintLevel ? { hintLevel: extra.hintLevel } : {}),
    ...(sendsResponse && extra.response ? { response: extra.response } : {}),
  };
}
