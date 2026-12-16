import type { CatalogCourse, LibraryCatalog } from "@/data/library-catalog";
import { OWNED_COURSES, OWNED_PRODUCTS, type OwnedCourse, type OwnedProduct } from "@/data/library-fixtures";
import { splitQuestionId } from "@/data/mcq/registry";
import { contextLabel, resolveSubject, SAMPLE_RECENT, subjectLabel, type ActivityItem, type ActivityKind } from "@/data/learner";
import { PLAN_ENDED_TAG, planCta, planIncludedTag, planTag, runningPass, type FeatureKey } from "@/data/learner-access";
import type { AccessStateId } from "@/data/pro-sessions";
import type { CourseProgress } from "@/components/course-player/progress-store";
import { deckActivity, noteActivity, practiceActivity } from "@/lib/learning/activity";
import type { DeckRecord, NoteRecord, PracticeSession } from "@/lib/learning/records";
import { isExpired, progressCounts, type ExamAttempt } from "@/lib/assessment/attempt";
import { attemptHref as examHref, resultsHref as examResultsHref } from "@/lib/assessment/links";
import { summarise } from "@/lib/assessment/results";
import { answeredCount, modeLabel, sourceLabel, type McqAttempt } from "@/lib/mcq/attempt";
import { resultsHref, solveHref, subjectParts } from "@/lib/mcq/links";
import { scoreText } from "@/lib/mcq/progress";
import { clockTime } from "@/lib/media-time";
import { routes } from "@/lib/routes";
import { isSitePath } from "@/lib/tab-store";
import { VIDEO_KIND_LABELS } from "@/data/video/model";
import { videoAccess, type VideoViewer } from "@/lib/video/access";
import { resumePoint, watchedShare, type VideoRecord } from "@/lib/video/progress";
import type { SavedItem } from "@/lib/wishlist";
import type { EntryAccess, EntryAction, LibraryEntry, LibraryType } from "./model";

/*
 * Adapters from each existing store to the library model (Phase 1B.5). Pure functions: the hook in
 * `use-library.ts` reads the stores and calls these, each source on its own, so one failing source
 * leaves the rest of the library working.
 */

export interface LibraryContext {
  readonly owner: string;
  /** The sample student (activity "sample"): the only account with sample purchases and activity. */
  readonly sample: boolean;
  readonly accessState: AccessStateId;
  readonly catalog: LibraryCatalog;
  /** Where "back" goes from a resumed MCQ attempt. */
  readonly from: string;
}

/* ---------- Shared pieces ---------- */

function subjectText(subjectKey: string | null): string {
  const subject = subjectKey ? resolveSubject(subjectKey) : null;
  return subject ? `${subjectLabel(subject.subject)} ${contextLabel(subject.board, subject.qualification.slug)}` : "";
}

export function topicOf(catalog: LibraryCatalog, subjectKey: string | null, topicId: string | null) {
  if (!subjectKey || !topicId) return null;
  return catalog.topics[subjectKey]?.find((topic) => topic.id === topicId) ?? null;
}

export function subtopicName(catalog: LibraryCatalog, subjectKey: string | null, topicId: string | null, subtopicId: string | null): string | null {
  if (!subtopicId) return null;
  return topicOf(catalog, subjectKey, topicId)?.subtopics.find((sub) => sub.id === subtopicId)?.name ?? null;
}

function searchText(...parts: readonly (string | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ").toLowerCase();
}

function safeAction(label: string, href: string | null | undefined): EntryAction | null {
  return href && isSitePath(href) ? { label, href } : null;
}

const FREE: EntryAccess = { source: "free", status: "open", label: "Free" };
const NOTES_OPEN: EntryAccess = { source: "undecided", status: "open", label: "Open today" };
const UNAVAILABLE: EntryAccess = { source: "free", status: "unavailable", label: "No longer available" };

/** A Student Plan feature: included while a sample plan runs, otherwise locked (never hidden). Labels name its plan. */
function proAccess(accessState: AccessStateId, feature: FeatureKey | null): EntryAccess {
  if (runningPass(accessState)) return { source: "pro", status: "open", label: planIncludedTag(feature) };
  return { source: "pro", status: "pro-locked", label: accessState === "expired" ? PLAN_ENDED_TAG : planTag(feature) };
}

/** The way on from a locked entry: the plan it needs on the plans page. */
function planAction(feature: FeatureKey | null): EntryAction | null {
  const cta = planCta(feature);
  return safeAction(cta.label, cta.href);
}

function base(
  partial: Pick<LibraryEntry, "key" | "type" | "title" | "kindLabel" | "access" | "action"> & Partial<LibraryEntry>,
): LibraryEntry {
  const topic = partial.topicId ?? null;
  return {
    subjectKey: null,
    subtopicId: null,
    version: null,
    savedAt: null,
    activityAt: null,
    progress: null,
    secondary: null,
    done: false,
    sample: false,
    savedId: null,
    search: "",
    ...partial,
    topicId: topic,
  };
}

/* ---------- Owned products (sample fixtures) ---------- */

export interface ProductView {
  readonly entry: LibraryEntry;
  readonly product: OwnedProduct;
}

/**
 * What the owned-product adapter reads. My Library passes its whole context; Home passes only the
 * slugs on sale (learner Home redesign, 14 Dec 2026), so it loads no catalog for its product cards.
 */
export interface OwnedContext {
  readonly sample: boolean;
  readonly catalog: Pick<LibraryCatalog, "products">;
}

function productAccess(product: OwnedProduct, catalog: Pick<LibraryCatalog, "products">): EntryAccess {
  if (product.status === "withdrawn" || !catalog.products.includes(product.productSlug)) {
    return { source: "purchase", status: "unavailable", label: "No longer available" };
  }
  if (product.status === "expired") return { source: "purchase", status: "expired", label: "Access ended" };
  return { source: "purchase", status: "open", label: "Bought · sample" };
}

export function ownedProducts(ctx: LibraryContext | OwnedContext): ProductView[] {
  if (!ctx.sample) return [];
  return OWNED_PRODUCTS.map((product) => {
    const access = productAccess(product, ctx.catalog);
    return {
      product,
      entry: base({
        key: `product:${product.productSlug}`,
        type: "product",
        title: product.title,
        kindLabel: product.category,
        subjectKey: product.subjectKey,
        access,
        action: access.status === "unavailable" ? null : safeAction(product.open?.label ?? "View product", product.open?.href),
        secondary: access.status === "unavailable" ? safeAction("Product help", routes.help("study-packs")) : null,
        // "Bought · sample" already says it's a sample; ended and withdrawn ones get the "Sample" tag.
        sample: access.status !== "open",
        activityAt: null,
        search: searchText(product.title, product.category, subjectText(product.subjectKey), product.session, product.variations.join(" ")),
      }),
    };
  });
}

/**
 * A product a demo Student Plan order would add, drawn as My Library draws an owned one (owner brief
 * "Complete End-to-End Purchase Experience", 16 Dec 2026). A preview only: nothing is owned, and the
 * card's tag says so. Fixture environment only (a plan demo exists nowhere else).
 */
export function previewProductView(product: OwnedProduct): ProductView {
  return {
    product,
    entry: base({
      key: `preview:${product.id}`,
      type: "product",
      title: product.title,
      kindLabel: product.category,
      subjectKey: product.subjectKey,
      // A neutral tag, as for "Sold separately": green is for what is bought.
      access: { source: "separate", status: "open", label: "Preview · not owned" },
      action: safeAction(product.open?.label ?? "View product", product.open?.href),
      secondary: null,
      sample: true,
      activityAt: null,
      search: searchText(product.title, product.category, subjectText(product.subjectKey), product.session),
    }),
  };
}

/* ---------- Owned courses (sample fixtures, real progress where this tab has it) ---------- */

export type CourseState = "not-started" | "in-progress" | "completed";

export interface CourseView {
  readonly entry: LibraryEntry;
  readonly owned: OwnedCourse;
  readonly course: CatalogCourse | null;
  readonly state: CourseState;
  readonly done: number;
  readonly total: number;
  /** The lesson Continue opens: the last one opened, else the first not finished. */
  readonly next: { readonly id: string; readonly title: string; readonly number: number } | null;
  /** Saved video position in `next`, in seconds (real progress only). */
  readonly resumeAt: number | null;
  /** Where the progress comes from: this tab's player, the sample fixture, or none yet. */
  readonly progressSource: "real" | "sample" | "none";
}

export const COURSE_STATE_LABELS: Readonly<Record<CourseState, string>> = {
  "not-started": "Not started",
  "in-progress": "In progress",
  completed: "Completed",
};

function hasProgress(progress: CourseProgress | null): progress is CourseProgress {
  return Boolean(progress && (progress.completed.length || progress.last));
}

/** Progress of one course, from this tab's player, or the sample when the tab has none. */
export function courseState(course: CatalogCourse, real: CourseProgress | null, sample: OwnedCourse["sampleProgress"]) {
  const ids = course.lessons.map(([id]) => id);
  const source: CourseView["progressSource"] = hasProgress(real) ? "real" : sample ? "sample" : "none";
  const completed = new Set(
    source === "real" ? real!.completed : source === "sample" ? (sample!.completed === "all" ? ids : sample!.completed) : [],
  );
  const done = ids.filter((id) => completed.has(id)).length;
  const last = source === "real" ? real!.last : source === "sample" ? sample!.last : null;
  const nextId = last && ids.includes(last) && !(done === ids.length) ? last : (ids.find((id) => !completed.has(id)) ?? null);
  const index = nextId ? ids.indexOf(nextId) : -1;
  const position = source === "real" && nextId ? (real!.positions[nextId] ?? 0) : 0;
  const state: CourseState = ids.length && done === ids.length ? "completed" : source === "none" ? "not-started" : "in-progress";
  return {
    state,
    done,
    total: ids.length,
    next: index >= 0 ? { id: nextId!, title: course.lessons[index]![1], number: index + 1 } : null,
    resumeAt: position > 3 ? position : null,
    progressSource: source,
  };
}

function courseProgressText(view: Omit<CourseView, "entry" | "owned" | "course">): string {
  if (view.state === "completed") return `All ${view.total} lessons finished`;
  if (view.state === "not-started") return `${view.total} lessons · not started`;
  const next = view.next ? ` · Next: lesson ${view.next.number}${view.resumeAt ? ` at ${clockTime(view.resumeAt)}` : ""}` : "";
  return `${view.done} of ${view.total} lessons${next}`;
}

/** Continue goes to the player: with real progress it reopens the last lesson at its saved place. */
function courseAction(slug: string, view: Omit<CourseView, "entry" | "owned" | "course">): EntryAction {
  if (view.state === "not-started") return { label: "Start course", href: routes.coursePlayer(slug) };
  if (view.state === "completed") return { label: "Watch again", href: routes.coursePlayer(slug, view.progressSource === "real" ? undefined : "l1") };
  return {
    label: view.next ? `Continue lesson ${view.next.number}` : "Continue",
    href: view.progressSource === "real" ? routes.coursePlayer(slug) : routes.coursePlayer(slug, view.next?.id),
  };
}

export function ownedCourses(ctx: LibraryContext, progressOf: (slug: string) => CourseProgress | null): CourseView[] {
  if (!ctx.sample) return [];
  return OWNED_COURSES.map((owned) => {
    const course = ctx.catalog.courses.find((item) => item.slug === owned.courseSlug) ?? null;
    if (!course) {
      return {
        owned,
        course: null,
        state: "not-started" as const,
        done: 0,
        total: 0,
        next: null,
        resumeAt: null,
        progressSource: "none" as const,
        entry: base({
          key: `course:${owned.courseSlug}`,
          type: "course",
          title: owned.title,
          kindLabel: owned.categoryLabel,
          subjectKey: owned.subjectKey,
          access: { source: "purchase", status: "unavailable", label: "No longer available" },
          action: null,
          sample: true,
          search: searchText(owned.title, owned.categoryLabel, subjectText(owned.subjectKey)),
        }),
      };
    }
    const real = progressOf(course.slug);
    const view = courseState(course, real, owned.sampleProgress);
    return {
      owned,
      course,
      ...view,
      entry: base({
        key: `course:${course.slug}`,
        type: "course",
        title: course.title,
        kindLabel: course.categoryLabel,
        subjectKey: course.subjectKey,
        access: { source: "purchase", status: "open", label: "Bought · sample" },
        progress: { value: view.total ? view.done / view.total : null, text: courseProgressText(view) },
        action: courseAction(course.slug, view),
        done: view.state === "completed",
        // The purchase is a sample (its access tag says so); "Sample" marks sample progress only.
        sample: view.progressSource === "sample",
        activityAt: view.progressSource === "real" ? (real?.updatedAt ?? null) : null,
        search: searchText(course.title, course.categoryLabel, subjectText(course.subjectKey)),
      }),
    };
  });
}

/* ---------- Saved items (the wishlist, one list for everything saved) ---------- */

const SAVED_TYPES: Readonly<Record<SavedItem["kind"], LibraryType>> = {
  product: "product",
  course: "course",
  question: "mcq",
  note: "note",
  "topic-question": "topical",
  flashcard: "flashcards",
};

/** The product or course slug a saved item points at. */
function slugOf(item: SavedItem): string {
  const match = /^\/(?:products|courses)\/([^/?#]+)/.exec(item.href);
  return match?.[1] ?? item.id;
}

function savedEntry(ctx: LibraryContext, item: SavedItem, owned: { products: ProductView[]; courses: CourseView[] }): LibraryEntry {
  const type = SAVED_TYPES[item.kind];
  const shared = {
    type,
    title: item.title,
    subjectKey: item.subjectKey ?? null,
    topicId: item.topicId ?? null,
    savedAt: item.savedAt ?? null,
    savedId: item.id,
  };
  const { catalog } = ctx;
  const topicName = topicOf(catalog, item.subjectKey ?? null, item.topicId ?? null)?.name;
  const search = searchText(item.title, item.category, item.boardCode, item.context, item.code, topicName);

  if (item.kind === "product" || item.kind === "course") {
    const slug = slugOf(item);
    const mine =
      item.kind === "product"
        ? owned.products.find((view) => view.product.productSlug === slug)?.entry
        : owned.courses.find((view) => view.owned.courseSlug === slug)?.entry;
    const exists = item.kind === "product" ? catalog.products.includes(slug) : catalog.courses.some((course) => course.slug === slug);
    const access: EntryAccess = !exists
      ? UNAVAILABLE
      : mine && mine.access.status !== "unavailable"
        ? mine.access
        : { source: "separate", status: "open", label: "Sold separately" };
    return base({
      ...shared,
      key: `${type}:${slug}`,
      kindLabel: item.category,
      subjectKey: item.subjectKey ?? catalog.courses.find((course) => course.slug === slug)?.subjectKey ?? null,
      access,
      action: !exists ? null : (mine?.action ?? safeAction(item.kind === "product" ? "View product" : "View course", item.href)),
      search,
    });
  }

  if (item.kind === "question") {
    const question = item.questionId ? splitQuestionId(item.questionId) : null;
    const exists = Boolean(question && catalog.mcqPapers.includes(question.paperId));
    const parts = item.subjectKey ? subjectParts(item.subjectKey) : null;
    return base({
      ...shared,
      key: `mcq:${item.questionId ?? item.id}`,
      kindLabel: "Multiple-choice question",
      access: exists ? FREE : UNAVAILABLE,
      action: exists ? safeAction("Open saved questions", item.href) : null,
      secondary: exists && parts ? safeAction("Practise saved", routes.mcqPractice(parts.board, parts.qualification, parts.subject, { set: "saved" })) : null,
      search,
    });
  }

  // Revision notes, written topical questions and flashcards (1B.4).
  const id = item.itemId ?? "";
  const index = catalog.learning;
  const exists = item.kind === "note" ? id in index.notes : item.kind === "flashcard" ? id in index.cards : id in index.questions;
  const subtopicId = item.subtopicId ?? (item.kind === "flashcard" ? index.cards[id] : item.kind === "topic-question" ? index.questions[id] : undefined) ?? null;
  const access = !exists ? UNAVAILABLE : item.kind === "topic-question" ? proAccess(ctx.accessState, "topic-questions") : item.kind === "note" ? NOTES_OPEN : FREE;
  const label = item.kind === "note" ? "Open note" : item.kind === "flashcard" ? "Practise deck" : "Open questions";
  return base({
    ...shared,
    key: `${type}:${id || item.id}`,
    kindLabel: item.category,
    subtopicId,
    version: item.kind === "note" ? (index.notes[id] ?? null) : null,
    access,
    action: exists ? safeAction(label, item.href) : null,
    secondary: exists && access.status === "pro-locked" ? planAction("topic-questions") : null,
    search: searchText(search, subtopicName(catalog, item.subjectKey ?? null, item.topicId ?? null, subtopicId)),
  });
}

/** Everything this owner saved, newest first, one entry per resource. */
export function savedEntries(ctx: LibraryContext, items: readonly SavedItem[], owned: { products: ProductView[]; courses: CourseView[] }): LibraryEntry[] {
  const mine = items.filter((item) => item.kind === "product" || item.kind === "course" || item.owner === ctx.owner);
  const seen = new Set<string>();
  const entries: LibraryEntry[] = [];
  for (const item of mine) {
    const entry = savedEntry(ctx, item, owned);
    if (seen.has(entry.key)) continue;
    seen.add(entry.key);
    entries.push(entry);
  }
  return entries;
}

/* ---------- Study history ---------- */

export function attemptEntry(ctx: LibraryContext, attempt: McqAttempt): LibraryEntry {
  const submitted = attempt.status === "submitted";
  const answered = answeredCount(attempt);
  const total = attempt.questionIds.length;
  return base({
    key: `mcq-attempt:${attempt.id}`,
    type: "mcq",
    title: attempt.title,
    kindLabel: `${modeLabel(attempt.mode)} · ${sourceLabel(attempt.source)}`,
    subjectKey: attempt.subjectKey,
    topicId: attempt.source.kind === "topic" ? attempt.source.topicId : null,
    subtopicId: attempt.source.kind === "topic" ? attempt.source.subtopicId : null,
    version: attempt.contentVersion,
    access: FREE,
    activityAt: attempt.submittedAt ?? attempt.updatedAt,
    progress:
      submitted && attempt.result
        ? { value: attempt.result.maxMarks ? attempt.result.marks / attempt.result.maxMarks : null, text: `Submitted · ${scoreText(attempt.result)}` }
        : { value: total ? answered / total : null, text: `${answered} of ${total} answered` },
    action: submitted ? { label: "Review results", href: resultsHref(attempt) } : { label: "Resume", href: solveHref(attempt, ctx.from) },
    done: submitted,
    search: searchText(attempt.title, sourceLabel(attempt.source), modeLabel(attempt.mode), subjectText(attempt.subjectKey), "multiple choice mcq"),
  });
}

const EXAM_KINDS = { mock: "Mock exam", custom: "Custom test", retry: "Practice retry" } as const;

/** A mock exam, custom test or practice retry attempt (Phase 1B.8). Free or Pro is not decided. */
export function examEntry(ctx: LibraryContext, attempt: ExamAttempt, now: number): LibraryEntry {
  const submitted = attempt.status === "submitted";
  const kind = EXAM_KINDS[attempt.assessment.type];
  let progress: LibraryEntry["progress"];
  let action: EntryAction | null;
  if (submitted) {
    const summary = summarise(attempt, now);
    progress = summary.complete
      ? { value: summary.max ? summary.awarded / summary.max : null, text: `Marked · ${summary.awarded}/${summary.max}` }
      : { value: null, text: `Submitted · ${summary.pending.questions} awaiting your marking` };
    const href = examResultsHref(attempt);
    action = href ? safeAction(summary.complete ? "View results" : "Mark and review", href) : null;
  } else {
    const counts = progressCounts(attempt);
    progress = { value: counts.total ? counts.answered / counts.total : null, text: `${counts.answered} of ${counts.total} answered` };
    const href = examHref(attempt);
    action = href ? safeAction(isExpired(attempt, now) ? "Open and submit" : "Resume", href) : null;
  }
  return base({
    key: `exam-attempt:${attempt.id}`,
    type: "exam",
    title: attempt.assessment.title,
    kindLabel: attempt.timer.limitMs === null ? `${kind} · untimed` : kind,
    subjectKey: attempt.subjectKey,
    version: attempt.assessment.version,
    access: NOTES_OPEN,
    activityAt: attempt.submittedAt ?? attempt.updatedAt,
    progress,
    action,
    done: submitted,
    search: searchText(attempt.assessment.title, kind, subjectText(attempt.subjectKey), "mock exam test"),
  });
}

function learningEntry(
  ctx: LibraryContext,
  type: LibraryType,
  record: { readonly id: string; readonly subjectKey: string; readonly topicId: string; readonly version: string; readonly updatedAt: number },
  activity: { readonly item: ActivityItem; readonly done: boolean },
  options: { exists: boolean; access: EntryAccess; kindLabel: string; open: string; reopen: string; current?: string | null },
): LibraryEntry {
  const outdated = options.current && options.current !== record.version;
  return base({
    key: `${type}-record:${record.id}`,
    type,
    title: activity.item.title,
    kindLabel: options.kindLabel,
    subjectKey: record.subjectKey,
    topicId: record.topicId,
    version: record.version,
    access: options.exists ? options.access : UNAVAILABLE,
    activityAt: record.updatedAt,
    progress: { value: activity.item.progress, text: `${activity.item.detail}${outdated ? " · updated since" : ""}` },
    action: options.exists ? safeAction(activity.done ? options.reopen : options.open, activity.item.href) : null,
    secondary: options.exists && options.access.status === "pro-locked" ? planAction("topic-questions") : null,
    done: activity.done,
    search: searchText(activity.item.title, options.kindLabel, subjectText(record.subjectKey), topicOf(ctx.catalog, record.subjectKey, record.topicId)?.name),
  });
}

export function noteEntry(ctx: LibraryContext, record: NoteRecord): LibraryEntry {
  return learningEntry(ctx, "note", record, noteActivity(record), {
    exists: record.id in ctx.catalog.learning.notes,
    current: ctx.catalog.learning.notes[record.id] ?? null,
    access: NOTES_OPEN,
    kindLabel: "Revision note",
    open: "Continue reading",
    reopen: "Read again",
  });
}

export function practiceEntry(ctx: LibraryContext, session: PracticeSession): LibraryEntry {
  return learningEntry(ctx, "topical", session, practiceActivity(session), {
    exists: true,
    access: proAccess(ctx.accessState, "topic-questions"),
    kindLabel: `Topical questions · ${session.label}`,
    open: "Continue set",
    reopen: "Review set",
  });
}

export function deckEntry(ctx: LibraryContext, record: DeckRecord): LibraryEntry {
  return learningEntry(ctx, "flashcards", record, deckActivity(record), {
    exists: record.id in ctx.catalog.learning.decks,
    current: ctx.catalog.learning.decks[record.id] ?? null,
    access: FREE,
    kindLabel: "Flashcard round",
    open: "Continue round",
    reopen: "Study again",
  });
}

/** A course with lessons opened in this tab by this owner. */
export function lessonEntry(ctx: LibraryContext, course: CatalogCourse, progress: CourseProgress, owned: OwnedCourse | undefined): LibraryEntry {
  const view = courseState(course, progress, null);
  return base({
    key: `lesson:${course.slug}`,
    type: "lesson",
    title: course.title,
    kindLabel: `Course lesson · ${course.categoryLabel}`,
    subjectKey: course.subjectKey,
    access: owned && ctx.sample ? { source: "purchase", status: "open", label: "Bought · sample" } : { source: "separate", status: "open", label: "Course preview" },
    activityAt: progress.updatedAt ?? null,
    progress: { value: view.total ? view.done / view.total : null, text: courseProgressText(view) },
    action: courseAction(course.slug, view),
    done: view.state === "completed",
    search: searchText(course.title, course.categoryLabel, subjectText(course.subjectKey), "course lesson video"),
  });
}

/**
 * One watched video (Phase 1B.6): one entry per video, whichever surface it was watched on, opening
 * where it was last watched. Course-player viewings are listed as the course lesson instead.
 */
export function videoEntry(ctx: LibraryContext, record: VideoRecord, viewer: VideoViewer | null): LibraryEntry {
  const video = ctx.catalog.videos[record.id];
  const access = video ? videoAccess(video, viewer) : null;
  const entryAccess: EntryAccess =
    !video || !access || access.status === "unavailable"
      ? UNAVAILABLE
      : access.status === "open"
        ? { source: access.source === "purchase" ? "purchase" : "pro", status: "open", label: access.label }
        : access.status === "locked"
          ? { source: access.pro ? "pro" : "separate", status: "pro-locked", label: access.label }
          : proAccess(ctx.accessState, null);
  const outdated = video && video.version !== record.version;
  const share = watchedShare(record);
  const resume = resumePoint(record);
  const question = record.surface === "question" || record.surface === "paper";
  const text = record.complete
    ? "Watched"
    : [
        `${record.chapters.length} of ${video?.chapters ?? record.chapters.length} chapters watched`,
        resume > 0 ? `stopped at ${clockTime(resume)}` : null,
      ]
        .filter(Boolean)
        .join(" · ");
  const kind = VIDEO_KIND_LABELS[record.kind];
  return base({
    key: `video:${record.id}`,
    type: "video",
    title: record.title,
    kindLabel: kind,
    subjectKey: record.subjectKey,
    topicId: video?.topicId ?? null,
    version: record.version,
    access: entryAccess,
    activityAt: record.updatedAt,
    progress: { value: share, text: `${text}${outdated ? " · updated since" : ""}` },
    action:
      video && entryAccess.status !== "unavailable"
        ? safeAction(record.complete ? "Watch again" : question ? "Resume explanation" : "Continue watching", record.href)
        : null,
    secondary: entryAccess.status === "pro-locked" && access?.status === "locked" && access.pro ? planAction(access.feature) : null,
    done: record.complete,
    search: searchText(record.title, kind, subjectText(record.subjectKey), topicOf(ctx.catalog, record.subjectKey, video?.topicId ?? null)?.name, "video"),
  });
}

const SAMPLE_TYPES: Readonly<Record<ActivityKind, LibraryType>> = {
  paper: "paper",
  note: "note",
  mcq: "mcq",
  lesson: "lesson",
  topical: "topical",
  pack: "product",
  flashcards: "flashcards",
  exam: "exam",
};

/** Opening labels for the sample activity: the reader keeps no page position, so papers just open. */
const SAMPLE_OPEN: Readonly<Record<ActivityKind, string>> = {
  paper: "Open paper",
  note: "Open note",
  mcq: "Open paper",
  lesson: "Open lesson",
  topical: "Open topic",
  pack: "View product",
  flashcards: "Open deck",
  exam: "Open",
};

const SAMPLE_KINDS: Readonly<Record<ActivityKind, string>> = {
  paper: "Past paper",
  note: "Revision note",
  mcq: "Multiple choice",
  lesson: "Course lesson",
  topical: "Topical past papers",
  pack: "Product",
  flashcards: "Flashcards",
  exam: "Mock exam or test",
};

/** The course a lesson entry opens (from its player link), or null. */
export function lessonCourse(entry: LibraryEntry): string | null {
  if (entry.type !== "lesson" || !entry.action) return null;
  return /\/course-player\/([^/?#]+)/.exec(entry.action.href)?.[1] ?? null;
}

/**
 * The sample student's labelled sample activity (1B.1 fixtures): never shown to anyone else. Paper
 * reading and pack-page visits are left out: nothing records them yet, so history doesn't show them.
 */
export function sampleHistory(ctx: LibraryContext): LibraryEntry[] {
  if (!ctx.sample) return [];
  return SAMPLE_RECENT.filter((item) => item.kind !== "paper" && item.kind !== "pack").map((item) => {
    const owned = item.kind === "pack" || item.kind === "lesson";
    return base({
      key: `sample:${item.id}`,
      type: SAMPLE_TYPES[item.kind],
      title: item.title,
      kindLabel: SAMPLE_KINDS[item.kind],
      subjectKey: item.subjectKey,
      access: owned ? { source: "purchase", status: "open", label: "Bought · sample" } : FREE,
      activityAt: new Date(`${item.when}T12:00:00`).getTime(),
      progress: { value: item.progress, text: item.detail },
      action: safeAction(SAMPLE_OPEN[item.kind], item.href),
      sample: true,
      search: searchText(item.title, item.detail, subjectText(item.subjectKey)),
    });
  });
}
