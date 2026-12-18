import { SAMPLE_CLIPS, type SampleClipId } from "../course-model";
import { questionVideos, SYNTHETIC_VIDEO, type QuestionVideo, type VideoResource } from "./model";

/*
 * The sample video set (Phase 1B.6): a small coherent set for CAIE IGCSE Physics 0625 and Biology
 * 0610, the subjects with 1B.3 multiple-choice papers and 1B.4 notes, questions and flashcards.
 * EVERY VIDEO HERE IS A SYNTHETIC SAMPLE: the three generated clips in `public/samples/video`
 * (no footage, no voice, no presenter), reused across videos. Titles and chapters describe what a
 * real recording would cover; the picture and captions are the clip's own and say they are a
 * sample. Nothing claims that real videos exist for these papers, that a presenter recorded them or
 * that a board reviewed them, and the synthetic past-paper PDFs don't contain these questions.
 *
 * Chapter times sit on the clip's own scene changes and never pass its real length (tested
 * against the MP4 headers). Kept tiny and free of fixtures, so any page can say which papers,
 * questions, topics and lessons have a video without loading the player or the media.
 */

const VERSION = "sample-1";

type Draft = Omit<VideoResource, "version" | "durationSec" | "thumbnail" | "captions" | "transcript" | "editorial" | "availability" | "related" | "lessons"> &
  Partial<Pick<VideoResource, "availability" | "related" | "lessons">>;

function define(draft: Draft): VideoResource {
  const clip: (typeof SAMPLE_CLIPS)[SampleClipId] = SAMPLE_CLIPS[draft.media];
  return {
    lessons: [],
    related: {},
    availability: "published",
    ...draft,
    version: VERSION,
    durationSec: clip.durationSec,
    thumbnail: clip.poster,
    captions: clip.captions,
    transcript: "captions",
    editorial: SYNTHETIC_VIDEO,
  };
}

const PHYSICS = "caie/igcse/physics-0625";
const BIOLOGY = "caie/igcse/biology-0610";
const PHYSICS_SYLLABUS = "sample/physics/v1";
const BIOLOGY_SYLLABUS = "sample/biology/v1";
// Course addresses and titles (the course list's; tested). The Physics course has no category yet.
const PHYSICS_CRASH = "caie-igcse-physics-0625-crash-course";
const BIOLOGY_SOLVING = "caie-igcse-biology-0610-yearly-solved-past-papers";
const PHYSICS_CRASH_TITLE = "Physics 0625";
const BIOLOGY_SOLVING_TITLE = "Biology 0610";

const mcq = (subject: string, paper: string, number: number) => ({ paper, number, mcqId: `${subject}/${paper}#${number}` });

export const VIDEOS: readonly VideoResource[] = [
  /* ---------- Past papers: one video, a chapter per question ---------- */
  define({
    id: `vid:${PHYSICS}:2025-mj-22`,
    kind: "paper-solution",
    title: "Paper 22, May/June 2025: questions 1–5 worked through",
    summary: "Each multiple-choice question solved in turn: read the question, rule out wrong options, check the answer.",
    subjectKey: PHYSICS,
    syllabusVersion: PHYSICS_SYLLABUS,
    topic: { topicId: "physics.motion" },
    paper: { item: "2025-mj-22" },
    question: null,
    media: "course-demo",
    chapters: [
      { id: "q1", title: "Question 1", start: 0, question: mcq(PHYSICS, "2025-mj-22", 1), topic: { topicId: "physics.motion", subtopicId: "physics.motion.motion-graphs" } },
      { id: "q2", title: "Question 2", start: 5, question: mcq(PHYSICS, "2025-mj-22", 2), topic: { topicId: "physics.motion", subtopicId: "physics.motion.acceleration" } },
      { id: "q3", title: "Question 3", start: 12, question: mcq(PHYSICS, "2025-mj-22", 3), topic: { topicId: "physics.motion", subtopicId: "physics.motion.speed-and-velocity" } },
      { id: "q4", title: "Question 4", start: 19, question: mcq(PHYSICS, "2025-mj-22", 4), topic: { topicId: "physics.motion", subtopicId: "physics.motion.motion-graphs" } },
      { id: "q5", title: "Question 5", start: 26, question: mcq(PHYSICS, "2025-mj-22", 5), topic: { topicId: "physics.motion", subtopicId: "physics.motion.motion-graphs" } },
    ],
    access: [{ kind: "pro", feature: "solving-videos" }],
    related: { deck: `deck:${PHYSICS}:physics.motion` },
  }),
  define({
    id: `vid:${BIOLOGY}:2026-mj-21`,
    kind: "paper-solution",
    title: "Paper 21, May/June 2026: questions 1–5 worked through",
    summary: "The first five multiple-choice questions, one at a time, with the reason each wrong option fails.",
    subjectKey: BIOLOGY,
    syllabusVersion: BIOLOGY_SYLLABUS,
    topic: null,
    paper: { item: "2026-mj-21" },
    question: null,
    media: "show-working",
    chapters: [
      { id: "q1", title: "Question 1", start: 0, question: mcq(BIOLOGY, "2026-mj-21", 1) },
      { id: "q2", title: "Question 2", start: 4, question: mcq(BIOLOGY, "2026-mj-21", 2) },
      { id: "q3", title: "Question 3", start: 9, question: mcq(BIOLOGY, "2026-mj-21", 3) },
      { id: "q4", title: "Question 4", start: 14, question: mcq(BIOLOGY, "2026-mj-21", 4) },
      { id: "q5", title: "Question 5", start: 19, question: mcq(BIOLOGY, "2026-mj-21", 5) },
    ],
    // Also the walkthrough lesson of the separately sold Biology 0610 course (same video, same progress).
    access: [
      { kind: "pro", feature: "solving-videos" },
      { kind: "course", course: BIOLOGY_SOLVING, lesson: "l8" },
    ],
    lessons: [{ course: BIOLOGY_SOLVING, lesson: "l8", number: 8, courseTitle: BIOLOGY_SOLVING_TITLE, lessonTitle: "Walkthrough: the first half of the paper" }],
  }),

  /* ---------- A long paper: one video per question, a chapter per part ---------- */
  define({
    id: `vid:${PHYSICS}:2024-mj-42:q6`,
    kind: "question-explanation",
    title: "Question 6: energy supplied and specific heat capacity",
    summary: "The heating experiment: energy from power and time, then the specific heat capacity from the results.",
    subjectKey: PHYSICS,
    syllabusVersion: PHYSICS_SYLLABUS,
    topic: { topicId: "physics.thermal-physics", subtopicId: "physics.thermal-physics.specific-heat-capacity" },
    paper: { item: "2024-mj-42" },
    question: { paper: "2024-mj-42", number: 6, topicQuestionId: "tq:physics.thermal-physics:02" },
    media: "command-words",
    chapters: [
      { id: "question", title: "Reading the question", start: 0, question: { paper: "2024-mj-42", number: 6, topicQuestionId: "tq:physics.thermal-physics:02" } },
      { id: "a", title: "(a) Energy supplied by the heater", start: 4, end: 16, question: { paper: "2024-mj-42", number: 6, part: "a" } },
      { id: "b", title: "(b) Specific heat capacity", start: 16, question: { paper: "2024-mj-42", number: 6, part: "b" } },
    ],
    access: [{ kind: "pro", feature: "solving-videos" }],
    related: { deck: `deck:${PHYSICS}:physics.thermal-physics`, questions: ["tq:physics.thermal-physics:03"] },
  }),
  define({
    id: `vid:${PHYSICS}:2024-mj-42:q7`,
    kind: "question-explanation",
    title: "Question 7: why the result is too high, and a better method",
    summary: "Where the heating experiment loses energy, and one change that makes the result more accurate.",
    subjectKey: PHYSICS,
    syllabusVersion: PHYSICS_SYLLABUS,
    topic: { topicId: "physics.thermal-physics", subtopicId: "physics.thermal-physics.specific-heat-capacity" },
    paper: { item: "2024-mj-42" },
    question: { paper: "2024-mj-42", number: 7, topicQuestionId: "tq:physics.thermal-physics:03" },
    media: "show-working",
    chapters: [
      { id: "question", title: "Reading the question", start: 0, question: { paper: "2024-mj-42", number: 7, topicQuestionId: "tq:physics.thermal-physics:03" } },
      { id: "a", title: "(a) Why the value is too high", start: 4, end: 14, question: { paper: "2024-mj-42", number: 7, part: "a" } },
      { id: "b", title: "(b) Making the result more accurate", start: 14, question: { paper: "2024-mj-42", number: 7, part: "b" } },
    ],
    access: [{ kind: "pro", feature: "solving-videos" }],
    related: { deck: `deck:${PHYSICS}:physics.thermal-physics`, questions: ["tq:physics.thermal-physics:02"] },
  }),
  define({
    id: `vid:${PHYSICS}:2023-mj-43:q3`,
    kind: "question-explanation",
    title: "Question 3: reading a speed–time graph",
    summary: "Describing the motion, the acceleration from the gradient and the distance from the area under the graph.",
    subjectKey: PHYSICS,
    syllabusVersion: PHYSICS_SYLLABUS,
    topic: { topicId: "physics.motion", subtopicId: "physics.motion.motion-graphs" },
    paper: { item: "2023-mj-43" },
    question: { paper: "2023-mj-43", number: 3, topicQuestionId: "tq:physics.motion:03" },
    media: "show-working",
    chapters: [
      { id: "question", title: "Reading the graph", start: 0, question: { paper: "2023-mj-43", number: 3, topicQuestionId: "tq:physics.motion:03" } },
      { id: "a", title: "(a) Describing the motion", start: 4, question: { paper: "2023-mj-43", number: 3, part: "a" } },
      { id: "b", title: "(b) Acceleration from the gradient", start: 9, question: { paper: "2023-mj-43", number: 3, part: "b" } },
      { id: "c", title: "(c) Distance from the area", start: 14, question: { paper: "2023-mj-43", number: 3, part: "c" } },
    ],
    access: [{ kind: "pro", feature: "solving-videos" }],
    related: { deck: `deck:${PHYSICS}:physics.motion`, questions: ["tq:physics.motion:02"] },
  }),

  /* ---------- Topic videos: a chapter per note section ---------- */
  define({
    id: `vid:${PHYSICS}:topic:physics.motion`,
    kind: "topic-revision",
    title: "Motion: the key ideas",
    summary: "Speed and velocity, acceleration and motion graphs, in the order of the revision note.",
    subjectKey: PHYSICS,
    syllabusVersion: PHYSICS_SYLLABUS,
    topic: { topicId: "physics.motion" },
    paper: null,
    question: null,
    media: "command-words",
    chapters: [
      { id: "intro", title: "What this topic covers", start: 0, topic: { topicId: "physics.motion" } },
      { id: "speed-and-velocity", title: "Speed and velocity", start: 4, topic: { topicId: "physics.motion", subtopicId: "physics.motion.speed-and-velocity" }, noteSection: "speed-and-velocity" },
      { id: "acceleration", title: "Acceleration", start: 10, topic: { topicId: "physics.motion", subtopicId: "physics.motion.acceleration" }, noteSection: "acceleration" },
      { id: "motion-graphs", title: "Motion graphs", start: 16, topic: { topicId: "physics.motion", subtopicId: "physics.motion.motion-graphs" }, noteSection: "motion-graphs" },
    ],
    // Also the Physics 0625 course's "Motion: the key ideas" lesson (same video, same progress).
    access: [
      { kind: "pro", feature: "revision-videos" },
      { kind: "course", course: PHYSICS_CRASH, lesson: "l3" },
    ],
    lessons: [{ course: PHYSICS_CRASH, lesson: "l3", number: 3, courseTitle: PHYSICS_CRASH_TITLE, lessonTitle: "Motion: the key ideas" }],
    related: { deck: `deck:${PHYSICS}:physics.motion`, questions: ["tq:physics.motion:01", "tq:physics.motion:03"] },
  }),
  define({
    id: `vid:${PHYSICS}:topic:physics.thermal-physics`,
    kind: "topic-revision",
    title: "Thermal physics: the key ideas",
    summary: "The particle model, specific heat capacity and how thermal energy is transferred.",
    subjectKey: PHYSICS,
    syllabusVersion: PHYSICS_SYLLABUS,
    topic: { topicId: "physics.thermal-physics" },
    paper: null,
    question: null,
    media: "course-demo",
    chapters: [
      { id: "intro", title: "What this topic covers", start: 0, topic: { topicId: "physics.thermal-physics" } },
      { id: "kinetic-particle-model", title: "Kinetic particle model", start: 5, topic: { topicId: "physics.thermal-physics", subtopicId: "physics.thermal-physics.kinetic-particle-model" }, noteSection: "kinetic-particle-model" },
      { id: "specific-heat-capacity", title: "Specific heat capacity", start: 12, topic: { topicId: "physics.thermal-physics", subtopicId: "physics.thermal-physics.specific-heat-capacity" }, noteSection: "specific-heat-capacity" },
      { id: "thermal-transfer", title: "Thermal transfer", start: 19, topic: { topicId: "physics.thermal-physics", subtopicId: "physics.thermal-physics.thermal-transfer" }, noteSection: "thermal-transfer" },
      { id: "summary", title: "Summary", start: 26, topic: { topicId: "physics.thermal-physics" } },
    ],
    access: [
      { kind: "pro", feature: "revision-videos" },
      { kind: "course", course: PHYSICS_CRASH, lesson: "l12" },
    ],
    lessons: [{ course: PHYSICS_CRASH, lesson: "l12", number: 12, courseTitle: PHYSICS_CRASH_TITLE, lessonTitle: "Thermal physics: the key ideas" }],
    related: { deck: `deck:${PHYSICS}:physics.thermal-physics`, questions: ["tq:physics.thermal-physics:01", "tq:physics.thermal-physics:02"] },
  }),
  define({
    id: `vid:${BIOLOGY}:topic:biology.cells`,
    kind: "topic-revision",
    title: "Cells: the key ideas",
    summary: "Cell structure, specialised cells and magnification, in the order of the revision note.",
    subjectKey: BIOLOGY,
    syllabusVersion: BIOLOGY_SYLLABUS,
    topic: { topicId: "biology.cells" },
    paper: null,
    question: null,
    media: "show-working",
    chapters: [
      { id: "intro", title: "What this topic covers", start: 0, topic: { topicId: "biology.cells" } },
      { id: "cell-structure", title: "Cell structure", start: 4, topic: { topicId: "biology.cells", subtopicId: "biology.cells.cell-structure" }, noteSection: "cell-structure" },
      { id: "specialised-cells", title: "Specialised cells", start: 9, topic: { topicId: "biology.cells", subtopicId: "biology.cells.specialised-cells" }, noteSection: "specialised-cells" },
      { id: "magnification", title: "Magnification", start: 14, topic: { topicId: "biology.cells", subtopicId: "biology.cells.magnification" }, noteSection: "magnification" },
    ],
    access: [{ kind: "pro", feature: "revision-videos" }],
    related: { deck: `deck:${BIOLOGY}:biology.cells`, questions: ["tq:biology.cells:01"] },
  }),
];

const BY_ID = new Map(VIDEOS.map((video) => [video.id, video]));

export function getVideo(id: string | null | undefined): VideoResource | null {
  return (id && BY_ID.get(id)) || null;
}

const published = (video: VideoResource) => video.availability === "published";

/** Videos for one paper of a subject: its paper solution first, then one per question. */
export function videosForPaper(subjectKey: string, paperSlug: string): VideoResource[] {
  return VIDEOS.filter((video) => published(video) && video.subjectKey === subjectKey && video.paper?.item === paperSlug).sort(
    (a, b) => Number(a.kind !== "paper-solution") - Number(b.kind !== "paper-solution") || (a.question?.number ?? 0) - (b.question?.number ?? 0),
  );
}

/** Paper slugs of a subject that have at least one video. */
export function papersWithVideos(subjectKey: string): Set<string> {
  return new Set(VIDEOS.filter((video) => published(video) && video.subjectKey === subjectKey && video.paper).map((video) => video.paper!.item));
}

const BY_QUESTION = questionVideos(VIDEOS);

/** The video and chapter that explain one question, by its MCQ bank or topical question id. */
export function videoForQuestion(questionId: string): QuestionVideo | null {
  return BY_QUESTION.get(questionId) ?? null;
}

const explains = (video: VideoResource, field: "mcqId" | "topicQuestionId") =>
  Boolean(video.question?.[field] || video.chapters.some((chapter) => chapter.question?.[field]));

/** A subject's videos that explain multiple-choice questions (the solver and its results). */
export function mcqVideosForSubject(subjectKey: string): VideoResource[] {
  return videosForSubject(subjectKey).filter((video) => explains(video, "mcqId"));
}

/** A subject's videos that explain topical written questions (topic practice). */
export function topicalVideosForSubject(subjectKey: string): VideoResource[] {
  return videosForSubject(subjectKey).filter((video) => explains(video, "topicQuestionId"));
}

/** A topic's revision video. */
export function videoForTopic(subjectKey: string, topicId: string): VideoResource | null {
  return VIDEOS.find((video) => published(video) && video.kind === "topic-revision" && video.subjectKey === subjectKey && video.topic?.topicId === topicId) ?? null;
}

/** The video a course lesson plays, when it is one of these resources. */
export function videoForLesson(courseSlug: string, lessonId: string): VideoResource | null {
  return VIDEOS.find((video) => published(video) && video.lessons.some((entry) => entry.course === courseSlug && entry.lesson === lessonId)) ?? null;
}

export function videosForSubject(subjectKey: string): VideoResource[] {
  return VIDEOS.filter((video) => published(video) && video.subjectKey === subjectKey);
}

export const VIDEO_SUBJECT_KEYS: readonly string[] = [...new Set(VIDEOS.map((video) => video.subjectKey))];
