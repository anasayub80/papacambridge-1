import { getSubject } from "../curriculum";
import { getCourse } from "../courses";
import { SAMPLE_CLIPS } from "../course-model";
import { deckFor, noteFor, writtenQuestionFor } from "../learning/registry";
import { subjectKey as keyOf } from "../learner";
import { loadPaperContent, isPreparedPaperId } from "../mcq/loaders";
import { findPastPaperItem, getPastPapers } from "../past-papers";
import { syllabusFor } from "../syllabus";
import type { BoardSlug } from "../boards";
import { chapterIssues, type VideoQuestionRef, type VideoResource, type VideoTopicRef } from "./model";

/*
 * Reference checks for video resources (Phase 1B.6): every subject, syllabus version, topic,
 * paper, question, note section, deck and course lesson a video names must exist, and its
 * chapters must be ordered and inside the video's real length. Server and test only: it loads the
 * MCQ banks and the learning registry. A future admin tool runs the same checks before publishing,
 * so a broken reference is caught before a student ever meets it.
 */

const PRO_FEATURE = {
  "paper-solution": "solving-videos",
  "question-explanation": "solving-videos",
  "topic-revision": "revision-videos",
  "course-lesson": null,
} as const;

function subjectOf(key: string) {
  const [board, qualification, slug] = key.split("/");
  const subject = board && qualification && slug ? getSubject(board as BoardSlug, qualification, slug) : undefined;
  return subject && keyOf(subject.boardSlug, subject.qualificationSlug, subject.slug) === key ? subject : null;
}

export async function videoIssues(video: VideoResource): Promise<string[]> {
  const issues: string[] = [];
  const say = (message: string) => issues.push(`${video.id}: ${message}`);
  const subject = subjectOf(video.subjectKey);
  if (!subject) {
    say(`unknown subject ${video.subjectKey}`);
    return issues;
  }
  if (!video.id.startsWith(`vid:${video.subjectKey}:`)) say("id must start with vid:<subject key>:");
  if (!video.title.trim() || !video.summary.trim()) say("missing title or summary");

  // The media and its real length.
  const clip = SAMPLE_CLIPS[video.media];
  if (!clip) say(`unknown media ${video.media}`);
  else if (video.durationSec !== clip.durationSec) say(`duration ${video.durationSec}s is not the clip's ${clip.durationSec}s`);
  for (const issue of chapterIssues(video.chapters, video.durationSec)) say(issue);

  // Syllabus version and topics.
  const syllabus = syllabusFor(subject, video.subjectKey);
  if (video.syllabusVersion !== null && video.syllabusVersion !== syllabus.id) say(`syllabus version ${video.syllabusVersion} is not ${syllabus.id}`);
  const checkTopic = (ref: VideoTopicRef, where: string) => {
    const topic = syllabus.topics.find((entry) => entry.id === ref.topicId);
    if (!topic) say(`${where}: unknown topic ${ref.topicId}`);
    else if (ref.subtopicId && !topic.subtopics.some((entry) => entry.id === ref.subtopicId)) say(`${where}: unknown subtopic ${ref.subtopicId}`);
  };
  if (video.topic) checkTopic(video.topic, "topic");

  // Paper and questions.
  const papers = getPastPapers(subject);
  if (video.paper) {
    const item = papers ? findPastPaperItem(papers, video.paper.item) : null;
    if (item?.type !== "paper") say(`unknown paper ${video.paper.item}`);
  }
  const paperId = video.paper ? `${video.subjectKey}/${video.paper.item}` : null;
  const mcq = paperId && isPreparedPaperId(paperId) ? await loadPaperContent(paperId) : null;
  const checkQuestion = (ref: VideoQuestionRef, where: string) => {
    if (!video.paper || ref.paper !== video.paper.item) say(`${where}: question paper ${ref.paper} is not the video's paper`);
    if (!Number.isInteger(ref.number) || ref.number < 1) say(`${where}: bad question number`);
    if (ref.mcqId) {
      const question = mcq?.questions.find((entry) => entry.id === ref.mcqId);
      if (!question) say(`${where}: unknown MCQ question ${ref.mcqId}`);
      else if (question.number !== ref.number) say(`${where}: ${ref.mcqId} is question ${question.number}, not ${ref.number}`);
    }
    if (ref.topicQuestionId) {
      const question = writtenQuestionFor(video.subjectKey, ref.topicQuestionId);
      if (!question) say(`${where}: unknown written question ${ref.topicQuestionId}`);
      else {
        const source = question.source;
        const filed = source.kind === "synthetic" ? source.samplePaper : source.paperId.split("/").pop();
        if (filed !== ref.paper || source.number !== ref.number) say(`${where}: ${ref.topicQuestionId} is filed under ${filed} Q${source.number}`);
      }
    }
    if (ref.part !== undefined && !/^[a-z](?:\((?:i|ii|iii|iv|v)\))?$/.test(ref.part)) say(`${where}: bad part ${ref.part}`);
  };
  if (video.question) checkQuestion(video.question, "question");

  // Chapters: what each one points at.
  video.chapters.forEach((chapter, index) => {
    const where = `chapter ${chapter.id || index + 1}`;
    if (chapter.question) checkQuestion(chapter.question, where);
    if (chapter.topic) checkTopic(chapter.topic, where);
    if (chapter.noteSection) {
      const topicId = chapter.topic?.topicId ?? video.topic?.topicId;
      const section = topicId ? noteFor(video.subjectKey, topicId)?.sections.find((entry) => entry.id === chapter.noteSection) : undefined;
      if (!section) say(`${where}: unknown note section ${chapter.noteSection}`);
      else if (chapter.topic?.subtopicId && chapter.topic.subtopicId !== section.subtopicId) say(`${where}: note section covers ${section.subtopicId}`);
    }
  });

  // What each kind needs.
  if (video.kind === "paper-solution") {
    if (!video.paper) say("a paper solution names its paper");
    if (video.chapters.length === 0 || video.chapters.some((chapter) => !chapter.question)) say("every chapter of a paper solution names its question");
  }
  if (video.kind === "question-explanation" && !video.question) say("a question explanation names its question");
  if (video.kind === "topic-revision") {
    if (!video.topic) say("a topic video names its topic");
    else if (!noteFor(video.subjectKey, video.topic.topicId)) say("a topic video belongs to a topic with a note");
  }

  // Course lessons that play this video.
  for (const entry of video.lessons) {
    const course = getCourse(entry.course);
    const all = course?.sections.flatMap((section) => section.lessons) ?? [];
    const lesson = all.find((item) => item.id === entry.lesson);
    if (!course || !lesson) say(`unknown lesson ${entry.course}#${entry.lesson}`);
    else {
      if (entry.courseTitle !== course.title || entry.lessonTitle !== lesson.title || all.indexOf(lesson) + 1 !== entry.number)
        say(`${entry.course}#${entry.lesson} is lesson ${all.indexOf(lesson) + 1}, "${lesson.title}" of "${course.title}"`);
      if (keyOf(course.subject.boardSlug, course.subject.qualificationSlug, course.subject.slug) !== video.subjectKey) say(`${entry.course} is another subject`);
      if (lesson.type !== "video" && lesson.type !== "walkthrough") say(`${entry.course}#${entry.lesson} is a ${lesson.type} lesson`);
      if (lesson.paper && video.paper && lesson.paper.item !== video.paper.item) say(`${entry.course}#${entry.lesson} works through ${lesson.paper.item}`);
    }
  }

  // Who may watch it: at least one route, each one consistent.
  if (video.access.length === 0) say("no access route");
  for (const route of video.access) {
    if (route.kind === "pro" && route.feature !== PRO_FEATURE[video.kind]) say(`Pro route ${route.feature} does not fit a ${video.kind}`);
    if (route.kind === "course" && !video.lessons.some((entry) => entry.course === route.course && entry.lesson === route.lesson))
      say(`course route ${route.course}#${route.lesson} is not one of its lessons`);
  }

  // Related study.
  if (video.related.deck && !(video.topic && deckFor(video.subjectKey, video.topic.topicId)?.id === video.related.deck)) say(`unknown deck ${video.related.deck}`);
  for (const id of video.related.questions ?? []) if (!writtenQuestionFor(video.subjectKey, id)) say(`unknown related question ${id}`);

  // Nothing about it may claim a real recording.
  if (video.editorial.status === "synthetic" && (video.editorial.presenter || video.editorial.reviewer || video.editorial.publishedAt))
    say("a synthetic video names no presenter, reviewer or publication date");
  return issues;
}

/** Every issue across a set of videos, including duplicate ids and two topic videos for one topic. */
export async function catalogIssues(videos: readonly VideoResource[]): Promise<string[]> {
  const issues: string[] = [];
  const ids = new Set<string>();
  const topics = new Set<string>();
  for (const video of videos) {
    if (ids.has(video.id)) issues.push(`${video.id}: duplicate id`);
    ids.add(video.id);
    if (video.kind === "topic-revision" && video.topic) {
      const key = `${video.subjectKey}:${video.topic.topicId}`;
      if (topics.has(key)) issues.push(`${video.id}: a second topic video for ${video.topic.topicId}`);
      topics.add(key);
    }
    issues.push(...(await videoIssues(video)));
  }
  return issues;
}
