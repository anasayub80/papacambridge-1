import { routes } from "@/lib/routes";
import type { BoardSlug } from "./boards";
import { FEATURE_RULES, type FeatureKey } from "./learner-access";
import type { SubtopicId, SyllabusSubtopic, SyllabusTopic, SyllabusVersion, TopicId } from "./syllabus";

/*
 * Topic resources (Phase 1B.2): what each resource kind opens for one topic of the shared syllabus
 * tree (`syllabus.ts`). Pure and small, so client components can use it: no curriculum, paper or
 * course fixtures are imported here. Labels follow FEATURE_RULES; nothing grants or blocks access.
 */

export function findTopic(version: SyllabusVersion, slugOrId: string): SyllabusTopic | null {
  return version.topics.find((topic) => topic.slug === slugOrId || topic.id === slugOrId) ?? null;
}

export function findSubtopic(topic: SyllabusTopic, slugOrId: string | null | undefined): SyllabusSubtopic | null {
  if (!slugOrId) return null;
  return topic.subtopics.find((sub) => sub.slug === slugOrId || sub.id === slugOrId) ?? null;
}

/** Previous and next topic in syllabus order. */
export function adjacentTopics(version: SyllabusVersion, topic: SyllabusTopic) {
  const index = version.topics.findIndex((entry) => entry.id === topic.id);
  return { previous: version.topics[index - 1] ?? null, next: version.topics[index + 1] ?? null };
}

/* ---------- Where the student is: one reference every resource, progress and AI context share ---------- */

export interface TopicRef {
  readonly subjectKey: string;
  readonly syllabusVersion: string;
  readonly topicId: TopicId;
  readonly subtopicId: SubtopicId | null;
}

/**
 * What the AI study tools would be told about where the student is (Phase 1B.7). Names and ids
 * only: no answers, no personal data. Nothing is sent anywhere in the prototype.
 */
export interface AiTopicContext {
  readonly ref: TopicRef;
  readonly subject: string;
  readonly board: string;
  readonly qualification: string;
  readonly syllabus: string;
  readonly topic: string;
  readonly subtopic: string | null;
}

export type TopicView = "notes" | "video" | "questions";
export const TOPIC_VIEWS: readonly TopicView[] = ["notes", "video", "questions"];

export type TopicResourceKind =
  | "notes"
  | "flashcards"
  | "topic-video"
  | "crash-course-lessons"
  | "topical-papers"
  | "topical-questions"
  | "mark-schemes"
  | "worked-answers"
  | "mcq-practice"
  | "custom-test";

export interface TopicResourceDef {
  readonly kind: TopicResourceKind;
  readonly view: TopicView;
  readonly label: string;
  readonly description: string;
  /** The feature whose Free/Pro rule (FEATURE_RULES) labels it. */
  readonly feature: FeatureKey;
  /** When the topic-level resource comes later than the feature itself (courses exist, lessons by topic don't). */
  readonly topicPhase?: string;
}

/** Every resource a topic can have, in display order within each view. */
export const TOPIC_RESOURCES: readonly TopicResourceDef[] = [
  { kind: "notes", view: "notes", label: "Revision notes", description: "The written notes for this topic.", feature: "revision-notes" },
  { kind: "flashcards", view: "notes", label: "Flashcards", description: "Key terms and facts from the notes.", feature: "flashcards" },
  { kind: "topic-video", view: "video", label: "Topic video", description: "A short video beside the notes.", feature: "revision-videos" },
  {
    kind: "crash-course-lessons",
    view: "video",
    // Lessons of the subject's topic-by-topic course. That course has no category yet (owner brief,
    // 17 Dec 2026), so it is named only as a course, never by a former category.
    label: "Course lessons",
    description: "The course lessons that cover this topic.",
    feature: "crash-courses",
  },
  {
    kind: "topical-papers",
    view: "questions",
    label: "Topical past papers",
    description: "Past-paper questions on this topic, opened in the paper they come from.",
    feature: "topical-papers",
  },
  {
    kind: "topical-questions",
    view: "questions",
    label: "Interactive topical questions",
    description: "Answer past-paper questions on this topic one at a time.",
    feature: "topic-questions",
  },
  { kind: "mark-schemes", view: "questions", label: "Mark schemes", description: "Each question's mark scheme, beside your answer.", feature: "topic-questions" },
  { kind: "worked-answers", view: "questions", label: "Worked answers", description: "Each question worked through step by step.", feature: "topic-questions" },
  {
    kind: "mcq-practice",
    view: "questions",
    label: "MCQ topical practice",
    description: "Multiple-choice questions on this topic, marked as you go.",
    feature: "mcq-solver",
  },
  {
    kind: "custom-test",
    view: "questions",
    label: "Custom test",
    description: "A timed or untimed test on this topic, built from its sample questions.",
    feature: "custom-tests",
  },
];

export type ResourceStatus =
  | { readonly state: "available"; readonly href: string }
  | { readonly state: "planned"; readonly phase: string; readonly related?: { readonly label: string; readonly href: string } }
  | { readonly state: "none"; readonly reason: string; readonly related?: { readonly label: string; readonly href: string } };

export interface TopicResource extends TopicResourceDef {
  readonly status: ResourceStatus;
}

/** What a subject has today, worked out once on the server from the fixtures. */
export interface SubjectResources {
  readonly board: BoardSlug;
  readonly qualification: string;
  readonly subject: string;
  readonly topicalPapers: boolean;
  /** Its sample papers include a multiple-choice paper (MCQ practice only makes sense then). */
  readonly mcq: boolean;
  readonly crashCourse: { readonly href: string; readonly title: string } | null;
}

/**
 * What one topic has beyond its subject's resources (Phase 1B.4): where its flashcards and its
 * interactive questions open, or null when the prototype has none for it.
 */
export interface TopicHas {
  /**
   * The topic's written note page (Phase 1B.4). There is no standalone Revision Notes section (owner
   * brief, 14 Dec 2026): only a written note has a page.
   */
  readonly note?: string | null;
  readonly flashcards: string | null;
  readonly questions: string | null;
  /** The topic's video in the workspace's Video view (Phase 1B.6). */
  readonly video?: string | null;
  /** The course lesson that covers the topic, in the course player. */
  readonly lesson?: { readonly label: string; readonly href: string } | null;
}

const NOTHING: TopicHas = { flashcards: null, questions: null };

function planned(def: TopicResourceDef): string | null {
  const built = FEATURE_RULES[def.feature].built;
  return def.topicPhase ?? (built === true ? null : built.phase);
}

/**
 * The resources of one topic (and subtopic), each with what it opens today: an existing page, the
 * phase it is planned for (with something related that exists), or why this subject has none.
 */
export function topicResources(
  have: SubjectResources,
  topic: SyllabusTopic,
  subtopic: SyllabusSubtopic | null,
  topicHas: TopicHas = NOTHING,
): TopicResource[] {
  const { board, qualification, subject } = have;
  return TOPIC_RESOURCES.map((def): TopicResource => {
    const phase = planned(def);
    let status: ResourceStatus;
    switch (def.kind) {
      case "notes":
        status = topicHas.note
          ? { state: "available", href: topicHas.note }
          : { state: "none", reason: "No written note for this topic in the prototype." };
        break;
      case "topical-papers":
        status = have.topicalPapers
          ? { state: "available", href: routes.topic(board, qualification, subject, topic.slug, { sub: subtopic?.name }) }
          : { state: "none", reason: "No sample topical papers for this subject yet." };
        break;
      case "topic-video":
        status = topicHas.video
          ? { state: "available", href: topicHas.video }
          : phase
            ? { state: "planned", phase }
            : { state: "none", reason: "No topic video for this topic in the prototype yet." };
        break;
      case "crash-course-lessons":
        status = topicHas.lesson
          ? { state: "available", href: topicHas.lesson.href }
          : have.crashCourse
            ? {
                state: "none",
                reason: "No course lesson is mapped to this topic in the prototype yet.",
                related: { label: `Open ${have.crashCourse.title}`, href: have.crashCourse.href },
              }
            : { state: "none", reason: "No course for this subject yet." };
        break;
      case "flashcards":
        status = topicHas.flashcards
          ? { state: "available", href: topicHas.flashcards }
          : phase
            ? { state: "planned", phase }
            : { state: "none", reason: "No flashcards for this topic in the prototype yet." };
        break;
      case "topical-questions":
      case "mark-schemes":
      case "worked-answers":
        status = topicHas.questions
          ? { state: "available", href: topicHas.questions }
          : phase
            ? {
                state: "planned",
                phase,
                ...(have.topicalPapers && def.kind === "topical-questions"
                  ? { related: { label: "Topical past papers (free, available now)", href: routes.topic(board, qualification, subject, topic.slug) } }
                  : {}),
              }
            : {
                state: "none",
                reason:
                  def.kind === "topical-questions"
                    ? "No interactive questions for this topic in the prototype yet. Topical past papers are free."
                    : "Comes with the topic's interactive questions, which this topic doesn't have yet.",
              };
        break;
      case "mcq-practice":
        status = have.mcq
          ? { state: "available", href: routes.mcqPractice(board, qualification, subject, { set: "topic", topic: topic.id, sub: subtopic?.id ?? null }) }
          : { state: "none", reason: "No multiple-choice papers are prepared for this subject yet." };
        break;
      case "custom-test":
        // The builder's bank is the written sample questions and the prepared multiple-choice questions.
        status =
          have.mcq || topicHas.questions
            ? { state: "available", href: routes.learnTests(board, qualification, subject, { topic: topic.id }) }
            : { state: "none", reason: "No sample questions to build a test from for this subject yet." };
        break;
      default:
        status = phase ? { state: "planned", phase } : { state: "none", reason: "Not available for this topic." };
    }
    return { ...def, status };
  });
}
