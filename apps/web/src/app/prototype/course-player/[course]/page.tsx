import { CoursePlayer } from "@/components/course-player/course-player";
import { courseLessons, getCourse, getCourses } from "@/data/courses";
import { hasPastPapers } from "@/data/past-papers";
import { notedTopicSlugs } from "@/data/topic-notes";
import { hasSyllabusPage, hasTopicalPapers } from "@/data/topics";
import { videoForLesson } from "@/data/video/catalog";
import type { VideoResource } from "@/data/video/model";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import "@/app/video.css";
import "@/app/assistant.css";
import "./player.css";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";

type Props = PageProps<"/prototype/course-player/[course]">;

export const dynamicParams = false;

export function generateStaticParams() {
  return getCourses().map((course) => ({ course: course.slug }));
}

/** The player fills the window: draw under notches, and shrink with the on-screen keyboard (notes). */
export const viewport: Viewport = {
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { course: slug } = await params;
  const course = getCourse(slug);
  if (!course) return NOT_FOUND_METADATA;
  return {
    title: `Lesson player prototype · ${course.title}`,
    description: `Prototype lesson player for the sample course ${course.title}.`,
    robots: { index: false },
  };
}

/**
 * Lesson-player prototype (Phase 1A.5C). Isolated under /prototype: no account, no access checks,
 * no saved progress beyond this browser tab. `?lesson=l7` opens a lesson.
 */
export default async function CoursePlayerPage({ params, searchParams }: Props) {
  const { course: slug } = await params;
  const course = getCourse(slug);
  if (!course) notFound();
  const { lesson } = await searchParams;
  const requested = Array.isArray(lesson) ? lesson[0] : lesson;
  const initialLessonId = courseLessons(course).some((item) => item.id === requested) ? requested! : null;
  const { subject } = course;
  // Lessons mapped to a video resource (1B.6): plain metadata; the player loads on Play.
  const videos: Record<string, VideoResource> = {};
  for (const item of courseLessons(course)) {
    const video = videoForLesson(course.slug, item.id);
    if (video) videos[item.id] = video;
  }
  return (
    <CoursePlayer
      course={course}
      initialLessonId={initialLessonId}
      has={{
        pastPapers: hasPastPapers(subject),
        topical: hasTopicalPapers(subject),
        notedTopics: notedTopicSlugs(subject),
        syllabus: hasSyllabusPage(subject),
      }}
      videos={videos}
    />
  );
}
