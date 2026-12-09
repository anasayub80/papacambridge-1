import { ContentSkeleton } from "@/components/learner/session-gate";
import { TopicWorkspace } from "@/components/learner/topic-workspace";
import { isBoardSlug } from "@/data/boards";
import { getQualification, getSubject } from "@/data/curriculum";
import { resolveSubject, SAMPLE_STUDENT_SUBJECTS, subjectKey, subjectLabel } from "@/data/learner";
import { subjectResources, syllabusFor } from "@/data/syllabus";
import { findTopic } from "@/data/topic-resources";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

/**
 * Only the sample student's subjects are prerendered: every subject's topics (about 1,500 pages)
 * would roughly quadruple the static build for a prototype route. Other topics render on demand
 * and unknown ones are a 404.
 */
export const dynamicParams = true;

export function generateStaticParams() {
  return SAMPLE_STUDENT_SUBJECTS.flatMap((key) => {
    const found = resolveSubject(key);
    if (!found) return [];
    return syllabusFor(found.subject, key).topics.map((topic) => ({
      board: found.board,
      qualification: found.qualification.slug,
      subject: found.subject.slug,
      topic: topic.slug,
    }));
  });
}

function resolve(board: string, qualification: string, slug: string, topicSlug: string) {
  if (!isBoardSlug(board) || !getQualification(board, qualification)) return null;
  const subject = getSubject(board, qualification, slug);
  if (!subject) return null;
  const key = subjectKey(board, qualification, subject.slug);
  const syllabus = syllabusFor(subject, key);
  const topic = findTopic(syllabus, topicSlug);
  return topic ? { board, qualification, subject, key, syllabus, topic } : null;
}

type Props = PageProps<"/learn/subjects/[board]/[qualification]/[subject]/topics/[topic]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject, topic } = await params;
  const found = resolve(board, qualification, subject, topic);
  return { title: found ? `${found.topic.name} · ${subjectLabel(found.subject)}` : "Topic" };
}

/**
 * Topic workspace (Phase 1B.2): the server resolves the subject, its topic tree and what each
 * resource can open today; the client reads the view and subtopic from the URL and adds the
 * sample progress and Pro labels.
 */
export default async function LearnerTopicPage({ params }: Props) {
  const { board, qualification, subject, topic } = await params;
  const found = resolve(board, qualification, subject, topic);
  if (!found) notFound();
  return (
    <Suspense fallback={<ContentSkeleton label="Loading the topic" />}>
      <TopicWorkspace
        subjectKey={found.key}
        syllabus={found.syllabus}
        topicSlug={found.topic.slug}
        have={subjectResources(found.board, found.qualification, found.subject)}
      />
    </Suspense>
  );
}
