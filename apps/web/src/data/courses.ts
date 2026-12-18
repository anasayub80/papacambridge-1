import type { BoardSlug } from "./boards";
import { getCourseSummaries } from "./course-list";
import {
  courseLessons,
  isListedCourse,
  LESSON_TYPES,
  type Course,
  type CourseFormat,
  type CourseSection,
  type CourseSummary,
  type Lesson,
} from "./course-model";
import { getBoardTerms, type Subject } from "./curriculum";
import { getPastPapers, paperHeading, seriesLabel, type PastPaper } from "./past-papers";
import { getTopicalQuestions, getTopics, hasTopicalPapers, type TopicalQuestion } from "./topics";

export * from "./course-list";
export * from "./course-model";

/**
 * Synthetic course fixtures for the Phase 1A.5 prototype (catalog, course pages, preview player
 * and the lesson-player prototype), built from the light list in `course-list.ts`. The model and
 * registries live in `course-model.ts`.
 *
 * Every course, objective, requirement, title and duration is sample data for design review:
 * nothing here describes real courses, instructors, availability, prices or outcomes.
 *
 * Media rule: the public model carries only public preview media (`preview` on a lesson, `demo` on
 * a course), and only the three synthetic clips in `public/samples/video`. Locked lessons have no
 * media reference at all. Real lesson media needs server-side access checks and signed delivery
 * (Phase 6).
 */

// ---------------------------------------------------------------------------------------------
// Fixture builders

/** What the section and text builders need to know about a course. */
type RawCourse = Pick<CourseSummary, "format"> & { readonly board: BoardSlug };

/** Deterministic sample durations (seconds), so pages and tests always agree. */
function sampleMinutes(seed: string, min: number, max: number): number {
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return (min + (hash % (max - min + 1))) * 60;
}

type LessonDraft = Omit<Lesson, "id" | "durationSec"> & { readonly minutes?: readonly [number, number] };
type SectionDraft = { readonly title: string; readonly lessons: readonly LessonDraft[] };

function finish(slug: string, drafts: readonly SectionDraft[]): CourseSection[] {
  let n = 0;
  return drafts.map((section, s) => ({
    id: `s${s + 1}`,
    title: section.title,
    lessons: section.lessons.map(({ minutes, ...lesson }) => {
      n += 1;
      return {
        ...lesson,
        id: `l${n}`,
        ...(minutes ? { durationSec: sampleMinutes(`${slug}:${n}`, minutes[0], minutes[1]) } : {}),
      };
    }),
  }));
}

const START_HERE: SectionDraft = {
  title: "Start here",
  lessons: [
    {
      title: "Reading the question: command words",
      type: "video",
      preview: "command-words",
      minutes: [5, 8],
      summary: "What the first word of a question asks you to do, and how much to write for it.",
    },
    {
      title: "Showing your working",
      type: "video",
      preview: "show-working",
      minutes: [6, 9],
      summary: "Setting out each step on its own line, so every step can be followed and checked.",
    },
  ],
};

/** The two most recent series with papers, two papers each (the paper fixtures decide which). */
function recentPapers(subject: Subject) {
  const collection = getPastPapers(subject);
  if (!collection) return null;
  const picked: { paper: PastPaper; heading: string; series: string }[] = [];
  for (const group of collection.groups.filter((g) => g.papers.length > 0).slice(0, 2)) {
    const seen = new Set<string>();
    for (const paper of group.papers) {
      if (seen.has(paper.paper) || seen.size === 2) continue;
      seen.add(paper.paper);
      picked.push({ paper, heading: paperHeading(collection, paper), series: seriesLabel(group) });
    }
  }
  return { collection, picked };
}

function solvingSections(raw: RawCourse, subject: Subject): SectionDraft[] {
  const found = recentPapers(subject);
  const terms = getBoardTerms(raw.board);
  const papers: SectionDraft[] = (found?.picked ?? []).map(({ paper, heading, series }) => {
    const ms = found?.collection.rules.docs.ms.label ?? "Mark scheme";
    const hasMs = paper.docs.some((doc) => doc.kind === "ms" && doc.available);
    const tier = paper.tier ? ` (${paper.tier})` : "";
    return {
      title: `${heading}${tier} · ${series}`,
      lessons: [
        {
          title: `Try it first: ${heading} under timed conditions`,
          type: "practice",
          summary: `Sit ${heading} from ${series} on your own before watching the walkthrough.`,
          paper: { item: paper.slug, label: `${heading}, ${series}` },
        },
        {
          title: "Walkthrough: the first half of the paper",
          type: "walkthrough",
          minutes: [14, 24],
          summary: `The first half of ${heading} worked through, with the method for each part.`,
          paper: { item: paper.slug, label: `${heading}, ${series}` },
        },
        {
          title: "Walkthrough: the second half of the paper",
          type: "walkthrough",
          minutes: [14, 24],
          summary: `The rest of ${heading}, including the longer questions at the end.`,
          paper: { item: paper.slug, label: `${heading}, ${series}` },
        },
        ...(hasMs
          ? [
              {
                title: `Marking your answers with the ${ms.toLowerCase()}`,
                type: "reading" as const,
                minutes: [4, 7] as const,
                summary: `How to compare your answers with the ${ms.toLowerCase()} line by line.`,
                paper: { item: paper.slug, doc: "ms" as const, label: `${ms}, ${heading}, ${series}` },
              },
            ]
          : []),
      ],
    };
  });
  return [
    START_HERE,
    ...papers,
    {
      title: "Review",
      lessons: [
        {
          title: "Mistakes that came up in these papers",
          type: "video",
          minutes: [8, 12],
          summary: `Slips that cost marks across the ${terms.syllabusTerm.toLowerCase()}'s papers in this course, and how to avoid them.`,
        },
        {
          title: "Your timed practice plan",
          type: "reading",
          minutes: [3, 5],
          summary: "A plan for sitting the remaining papers under exam conditions.",
        },
      ],
    },
  ];
}

function recapSections(raw: RawCourse, subject: Subject): SectionDraft[] {
  // Every topic ends with a quick check: its past-paper questions where the subject has topical
  // papers, otherwise a check against the topic's revision notes (restored 14 Dec 2026: removing
  // the standalone Revision Notes section never meant removing these lessons).
  const topical = hasTopicalPapers(subject);
  const topics: SectionDraft[] = getTopics(subject)
    .slice(0, 6)
    .map((topic, i) => ({
      title: topic.name,
      lessons: [
        {
          title: `${topic.name}: the key ideas`,
          type: "video",
          minutes: [9, 16],
          summary: `${topic.subtopics.slice(0, 3).join(", ")}: the ideas to know, in order.`,
          topicSlug: topic.slug,
        },
        {
          title: `${topic.name}: exam questions worked through`,
          type: "video",
          minutes: [10, 18],
          summary: `Exam-style questions on ${topic.name.toLowerCase()}, one step at a time.`,
          topicSlug: topic.slug,
          // The first topic's worked questions are the course's second free preview.
          ...(i === 0 ? { preview: "show-working" as const } : {}),
        },
        {
          title: `Quick check: ${topic.name.toLowerCase()}`,
          type: "practice" as const,
          summary: topical
            ? `Past-paper questions on ${topic.name.toLowerCase()} to try on your own.`
            : `Check yourself against the revision notes for ${topic.name.toLowerCase()}.`,
          topicSlug: topic.slug,
        },
      ],
    }));
  return [
    {
      title: "Start here",
      lessons: [
        { ...START_HERE.lessons[0]! },
        {
          title: "Planning your last weeks of revision",
          type: "reading",
          minutes: [4, 6],
          summary: "Splitting the remaining weeks between topics, practice and rest.",
        },
      ],
    },
    ...topics,
    {
      title: "Before the exam",
      lessons: [
        {
          title: "Final checklist",
          type: "reading",
          minutes: [3, 5],
          summary: "What to check the week before, and on the day.",
        },
      ],
    },
  ];
}

/**
 * Full Syllabus Video Courses (sample, owner brief 18 Dec 2026): every sample topic in order, a
 * lesson per subtopic taught from the start, then worked examples and a check on the topic.
 */
function syllabusSections(raw: RawCourse, subject: Subject): SectionDraft[] {
  const syllabus = getBoardTerms(raw.board).syllabusTerm.toLowerCase();
  const topical = hasTopicalPapers(subject);
  const topics: SectionDraft[] = getTopics(subject).map((topic, i) => ({
    title: topic.name,
    lessons: [
      ...topic.subtopics.map((subtopic) => ({
        title: subtopic,
        type: "video" as const,
        minutes: [8, 15] as const,
        summary: `${subtopic}: the ideas explained from the start, with a short example.`,
        topicSlug: topic.slug,
      })),
      {
        title: `${topic.name}: worked examples`,
        type: "video" as const,
        minutes: [10, 16] as const,
        summary: `Examples on ${topic.name.toLowerCase()} worked through, one step at a time.`,
        topicSlug: topic.slug,
        // The first topic's worked examples are the course's second free preview.
        ...(i === 0 ? { preview: "show-working" as const } : {}),
      },
      {
        title: `Check your understanding: ${topic.name.toLowerCase()}`,
        type: "practice" as const,
        summary: topical
          ? `Past-paper questions on ${topic.name.toLowerCase()} to try on your own.`
          : `Check yourself against the revision notes for ${topic.name.toLowerCase()}.`,
        topicSlug: topic.slug,
      },
    ],
  }));
  return [
    {
      title: "Start here",
      lessons: [
        { ...START_HERE.lessons[0]! },
        {
          title: `How this course follows the ${syllabus}`,
          type: "reading",
          minutes: [3, 5],
          summary: `The topics in the order this course teaches them, and how to tick each one off the ${syllabus}.`,
        },
      ],
    },
    ...topics,
    {
      title: "Bringing it together",
      lessons: [
        {
          title: "Questions that join topics together",
          type: "video",
          minutes: [8, 12],
          summary: "Where two topics meet in one question, and how to see which ideas it needs.",
        },
        {
          title: "Moving on to past papers",
          type: "reading",
          minutes: [3, 5],
          summary: "When to start whole past papers, and how to use them to find the topics to revisit.",
        },
      ],
    },
  ];
}

/** Up to `limit` of a topic's sample questions, from different papers, most recent series first. */
function questionsOn(questions: readonly TopicalQuestion[], topic: string, limit: number): TopicalQuestion[] {
  const picked: TopicalQuestion[] = [];
  const papers = new Set<string>();
  for (const question of questions) {
    if (picked.length === limit) break;
    if (question.topic !== topic || papers.has(question.paper.slug)) continue;
    papers.add(question.paper.slug);
    picked.push(question);
  }
  return picked;
}

/**
 * Topical Solved Past Papers Video Courses (sample, owner brief 18 Dec 2026): per sample topic, the
 * questions to try first, three past-paper questions on it solved on video (from the topical sample,
 * so each opens its paper in the reader), and what they have in common.
 */
function topicalSections(raw: RawCourse, subject: Subject): SectionDraft[] {
  const terms = getBoardTerms(raw.board);
  const collection = getPastPapers(subject);
  const questions = collection && hasTopicalPapers(subject) ? getTopicalQuestions(collection) : [];
  const topics: SectionDraft[] = getTopics(subject).flatMap((topic) => {
    const picked = questionsOn(questions, topic.slug, 3);
    if (!collection || picked.length === 0) return [];
    const name = topic.name.toLowerCase();
    return [
      {
        title: topic.name,
        lessons: [
          {
            title: `Try them first: ${name} questions`,
            type: "practice" as const,
            summary: `The past-paper questions on ${name} in this section, to try on your own before the solutions.`,
            topicSlug: topic.slug,
          },
          ...picked.map((question) => {
            const heading = paperHeading(collection, question.paper);
            const tier = question.paper.tier ? ` (${question.paper.tier})` : "";
            const series = seriesLabel(question.paper);
            return {
              title: `${question.subtopic}: question ${question.number}, ${series}`,
              type: "walkthrough" as const,
              minutes: [4, 9] as const,
              summary: `Question ${question.number} of ${heading}${tier}, ${series}, solved step by step.`,
              paper: { item: question.paper.slug, label: `${heading}${tier}, ${series}` },
              topicSlug: topic.slug,
            };
          }),
          {
            title: `${topic.name}: what these questions have in common`,
            type: "video" as const,
            minutes: [5, 9] as const,
            summary: `The methods that came up across the ${name} questions, and when to use each.`,
            topicSlug: topic.slug,
          },
        ],
      },
    ];
  });
  return [
    START_HERE,
    ...topics,
    {
      title: "Review",
      lessons: [
        {
          title: "Mistakes that came up in these questions",
          type: "video",
          minutes: [8, 12],
          summary: `Slips that cost marks across the ${terms.syllabusTerm.toLowerCase()}'s topics in this course, and how to avoid them.`,
        },
        {
          title: "Your topic-by-topic practice plan",
          type: "reading",
          minutes: [3, 5],
          summary: "A plan for the remaining questions on each topic, weakest topics first.",
        },
      ],
    },
  ];
}

/** Each sample course shape's sections: one model, one builder per shape. */
const SECTIONS: Readonly<Record<CourseFormat, (raw: RawCourse, subject: Subject) => SectionDraft[]>> = {
  papers: solvingSections,
  topics: recapSections,
  syllabus: syllabusSections,
  topical: topicalSections,
};

function objectivesFor(raw: RawCourse, subject: Subject): string[] {
  const terms = getBoardTerms(raw.board);
  const syllabus = terms.syllabusTerm.toLowerCase();
  if (raw.format === "papers") {
    const component = getPastPapers(subject)?.componentTerm.toLowerCase() ?? "paper";
    return [
      `Work through recent ${subject.name} ${component}s question by question`,
      "Set out working so each step can be followed and checked",
      "Read command words and plan how much to write for each part",
      `Mark your own answers against the published ${getPastPapers(subject)?.rules.docs.ms.label.toLowerCase() ?? "mark scheme"}`,
    ];
  }
  if (raw.format === "syllabus") {
    return [
      `Learn every ${subject.name} topic of the ${syllabus} in order, from the start`,
      "See each idea used in a worked example before you practise it",
      "Check your understanding at the end of every topic",
      "Know when you are ready to move on to past papers",
    ];
  }
  if (raw.format === "topical") {
    return [
      `Solve recent ${subject.name} past-paper questions one topic at a time`,
      "See the method each kind of question needs, step by step",
      "Find the topics to practise next from the questions you try first",
      `Mark your own answers against the published ${getPastPapers(subject)?.rules.docs.ms.label.toLowerCase() ?? "mark scheme"}`,
    ];
  }
  return [
    `Recap the main ${subject.name} topics of the ${syllabus} in order`,
    "See an exam-style question worked through for each topic",
    "Find the topics to revise next with a quick check after each one",
    "Plan the final weeks before the exam",
  ];
}

function requirementsFor(raw: RawCourse, subject: Subject): string[] {
  const syllabus = getBoardTerms(raw.board).syllabusTerm.toLowerCase();
  const calculator = subject.group === "mathematics" || subject.name.toLowerCase().includes("physics");
  if (raw.format === "papers") {
    return [
      `You have studied most of the ${syllabus}: this course practises it rather than teaching it from the start`,
      ...(calculator ? ["A calculator, where the paper allows one"] : []),
      "The papers themselves, free in the past papers section",
    ];
  }
  if (raw.format === "syllabus") {
    return [
      "Each topic starts from the beginning: no earlier study of it is needed",
      ...(calculator ? ["A calculator for the worked examples"] : []),
    ];
  }
  if (raw.format === "topical") {
    return [
      `You have studied the topics in class: this course practises the ${syllabus} with past-paper questions rather than teaching it`,
      ...(calculator ? ["A calculator, where the paper allows one"] : []),
      "The questions themselves, free in the topical past papers section",
    ];
  }
  return [`Best after you have covered the ${syllabus} once in class`];
}

// ---------------------------------------------------------------------------------------------
// Full courses

function build(summary: CourseSummary): Course {
  const raw: RawCourse = { board: summary.board.slug, format: summary.format };
  const { subject } = summary;
  const drafts = SECTIONS[raw.format](raw, subject);
  return {
    ...summary,
    objectives: objectivesFor(raw, subject),
    requirements: requirementsFor(raw, subject),
    sections: finish(summary.slug, drafts),
  };
}

const COURSES: readonly Course[] = getCourseSummaries().map(build);
const BY_SLUG = new Map(COURSES.map((course) => [course.slug, course]));

// ---------------------------------------------------------------------------------------------
// Lookups

export function getCourses(): readonly Course[] {
  return COURSES;
}

export function getCourse(slug: string): Course | undefined {
  return BY_SLUG.get(slug);
}

export function previewLessons(course: Course): readonly Lesson[] {
  return courseLessons(course).filter((lesson) => lesson.preview);
}

export interface CourseStats {
  readonly sections: number;
  readonly lessons: number;
  readonly previews: number;
  /** Sum of the sample durations of playable lessons. */
  readonly videoSec: number;
}

export function courseStats(course: Course): CourseStats {
  const lessons = courseLessons(course);
  return {
    sections: course.sections.length,
    lessons: lessons.length,
    previews: lessons.filter((lesson) => lesson.preview).length,
    videoSec: lessons
      .filter((lesson) => LESSON_TYPES[lesson.type].playable)
      .reduce((sum, lesson) => sum + (lesson.durationSec ?? 0), 0),
  };
}

/** Courses for the same subject first, then the same board and qualification, then the subject on other boards. */
export function relatedCourses(course: Course, limit = 3): Course[] {
  const score = (other: Course) =>
    other.subject === course.subject
      ? 0
      : other.board.slug === course.board.slug && other.qualification.slug === course.qualification.slug
        ? 1
        : other.subject.name === course.subject.name
          ? 2
          : other.board.slug === course.board.slug
            ? 3
            : 4;
  // Listed courses only: a course with no category yet is never suggested.
  return COURSES.filter((other) => other !== course && isListedCourse(other) && score(other) < 4)
    .map((other, index) => ({ other, rank: score(other) * 100 + index }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map(({ other }) => other);
}
