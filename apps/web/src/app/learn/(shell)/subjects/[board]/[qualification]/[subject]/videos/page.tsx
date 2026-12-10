import { ContentSkeleton } from "@/components/learner/session-gate";
import { SubjectVideos, type CourseVideoGroup, type PaperVideoEntry, type TopicVideoEntry } from "@/components/video-learning/subject-videos";
import { isBoardSlug } from "@/data/boards";
import { getCourse } from "@/data/courses";
import { getQualification, getSubject } from "@/data/curriculum";
import { contextLabel, resolveSubject, subjectKey, subjectLabel } from "@/data/learner";
import { findPastPaperItem, getPastPapers, paperHeading } from "@/data/past-papers";
import { syllabusFor } from "@/data/syllabus";
import { VIDEO_SUBJECT_KEYS, videosForSubject } from "@/data/video/catalog";
import { routes } from "@/lib/routes";
import { videoHref } from "@/lib/video/links";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

/** Subjects with sample videos are prerendered; any other subject renders its empty sections on demand. */
export const dynamicParams = true;

export function generateStaticParams() {
  return VIDEO_SUBJECT_KEYS.flatMap((key) => {
    const found = resolveSubject(key);
    return found ? [{ board: found.board, qualification: found.qualification.slug, subject: found.subject.slug }] : [];
  });
}

type Props = PageProps<"/learn/subjects/[board]/[qualification]/[subject]/videos">;

function resolve(board: string, qualification: string, slug: string) {
  if (!isBoardSlug(board) || !getQualification(board, qualification)) return null;
  const subject = getSubject(board, qualification, slug);
  return subject ? { board, qualification, subject, key: subjectKey(board, qualification, subject.slug) } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject } = await params;
  const found = resolve(board, qualification, subject);
  return { title: found ? `Videos · ${subjectLabel(found.subject)}` : "Videos" };
}

/**
 * A subject's videos (Phase 1B.6). The server resolves the metadata (papers, topics, lessons) as
 * plain data; no player, media or caption file loads on this page.
 */
export default async function SubjectVideosPage({ params }: Props) {
  const { board, qualification, subject: slug } = await params;
  const found = resolve(board, qualification, slug);
  if (!found) notFound();
  const { subject, key } = found;
  const videos = videosForSubject(key);
  const collection = getPastPapers(subject);
  const syllabus = syllabusFor(subject, key);

  const papers: PaperVideoEntry[] = [];
  for (const video of videos) {
    if (!video.paper || (video.kind !== "paper-solution" && video.kind !== "question-explanation")) continue;
    const item = collection ? findPastPaperItem(collection, video.paper.item) : null;
    const href = videoHref(video);
    if (!collection || item?.type !== "paper" || !href) continue;
    papers.push({
      video,
      href,
      year: item.group.year,
      session: item.group.session.id,
      sessionLabel: item.group.session.label,
      heading: paperHeading(collection, item.paper),
    });
  }
  papers.sort((a, b) => b.year - a.year || a.heading.localeCompare(b.heading) || (a.video.question?.number ?? 0) - (b.video.question?.number ?? 0));

  const topics: TopicVideoEntry[] = videos.flatMap((video) => {
    const topic = video.kind === "topic-revision" && video.topic ? syllabus.topics.find((entry) => entry.id === video.topic!.topicId) : undefined;
    const href = topic ? videoHref(video) : null;
    return topic && href ? [{ video, href, topicName: topic.name }] : [];
  });

  const byCourse = new Map<string, CourseVideoGroup>();
  for (const video of videos) {
    for (const lesson of video.lessons) {
      const course = getCourse(lesson.course);
      if (!course) continue;
      const group = byCourse.get(lesson.course) ?? { course: lesson.course, title: course.title, href: routes.course(lesson.course), lessons: [] };
      byCourse.set(lesson.course, {
        ...group,
        lessons: [...group.lessons, { video, href: routes.coursePlayer(lesson.course, lesson.lesson), number: lesson.number, title: lesson.lessonTitle }],
      });
    }
  }
  const courses = [...byCourse.values()].map((group) => ({ ...group, lessons: [...group.lessons].sort((a, b) => a.number - b.number) }));

  return (
    <Suspense fallback={<ContentSkeleton label="Loading the videos" />}>
      <SubjectVideos
        subjectName={subject.name}
        subjectLabel={subjectLabel(subject)}
        eyebrow={contextLabel(found.board, found.qualification)}
        subjectHref={routes.learnSubject(found.board, found.qualification, subject.slug)}
        papers={papers}
        topics={topics}
        courses={courses}
      />
    </Suspense>
  );
}
