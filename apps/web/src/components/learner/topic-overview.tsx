"use client";

import { sampleSubtopicsDone, sampleTopicProgress, type LearnerSubject } from "@/data/learner";
import type { SyllabusTopic, SyllabusVersion } from "@/data/syllabus";
import { routes } from "@/lib/routes";
import { ArrowRight, BookOpenText } from "lucide-react";
import Link from "next/link";
import { useLearner } from "./learner-context";
import { Meter, Section } from "./parts";

/** Sample progress through a topic for this student: null for anyone without sample activity. */
export function useTopicProgress(subject: LearnerSubject | null): (topic: SyllabusTopic) => number | null {
  const { activity } = useLearner();
  return (topic) => (subject && activity === "sample" ? sampleTopicProgress(subject.key, topic.order) : null);
}

export function progressText(progress: number | null, topic: SyllabusTopic): string {
  const count = topic.subtopics.length;
  if (progress === null) return `${count} subtopics`;
  if (progress >= 1) return `Done · ${count} of ${count} subtopics`;
  if (progress <= 0) return `Not started · ${count} subtopics`;
  return `${sampleSubtopicsDone(progress, count)} of ${count} subtopics`;
}

function topicHref(subject: LearnerSubject, topic: SyllabusTopic, params: { view?: string; sub?: string } = {}): string {
  return routes.learnTopic(subject.board, subject.qualification.slug, subject.subject.slug, topic.slug, params);
}

/**
 * "Continue studying" for this subject, as one line (1B.11D): the topic the sample student is
 * part-way through, or the first unfinished topic (the first topic for anyone without activity).
 */
export function ContinueTopic({ subject, syllabus }: { subject: LearnerSubject; syllabus: SyllabusVersion }) {
  const progressOf = useTopicProgress(subject);
  const current = syllabus.topics.find((topic) => {
    const value = progressOf(topic);
    return value !== null && value > 0 && value < 1;
  });
  const topic = current ?? syllabus.topics.find((entry) => (progressOf(entry) ?? 0) < 1) ?? syllabus.topics[0];
  if (!topic) return null;
  const progress = progressOf(topic);
  const started = progress !== null && progress > 0;
  const next = started ? topic.subtopics[sampleSubtopicsDone(progress, topic.subtopics.length)] : topic.subtopics[0];
  return (
    <section className="lnext" aria-label="Continue studying">
      <BookOpenText className="lnext__icon" width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
      <div className="lnext__body">
        <p className="lnext__title">
          <span className="sr-only">{started ? "Continue " : "Start with "}</span>
          {topic.name}
          {progress !== null ? <span className="tag tag--amber">Sample</span> : null}
        </p>
        <p className="lnext__meta">
          <span>
            Topic {topic.order} of {syllabus.topics.length}
          </span>
          <span>{started && next ? `Next: ${next.name}` : progressText(progress, topic)}</span>
        </p>
        {progress !== null ? <Meter value={progress} label={`${Math.round(progress * 100)}% of ${topic.name} (sample)`} /> : null}
      </div>
      <Link className="btn btn--primary btn--sm lnext__go" href={topicHref(subject, topic, next && started ? { view: "notes", sub: next.slug } : { view: "notes" })}>
        {started ? "Continue" : "Start this topic"}
        <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
      </Link>
    </section>
  );
}

/** The subject's topics in syllabus order, each with sample progress and a link to its workspace. */
export function TopicOverview({ subject, syllabus }: { subject: LearnerSubject; syllabus: SyllabusVersion }) {
  const progressOf = useTopicProgress(subject);
  const anyProgress = syllabus.topics.some((topic) => progressOf(topic) !== null);
  return (
    <Section id="subject-topics" title="Topics" sample={anyProgress}>
      <p className="lsec__lede">
        {syllabus.label}: broad topics for review, not {subject.boardCode}&rsquo;s official syllabus.
        {anyProgress ? " Progress is sample data." : ""}
      </p>
      <ol className="ltopics">
        {syllabus.topics.map((topic) => {
          const progress = progressOf(topic);
          return (
            <li key={topic.id}>
              <Link className="ltopic" href={topicHref(subject, topic)} data-done={progress !== null && progress >= 1 ? "" : undefined}>
                <span className="ltopic__n pc-tabular" aria-hidden="true">
                  {topic.order}
                </span>
                <span className="ltopic__text">
                  <span className="ltopic__name">{topic.name}</span>
                  <span className="ltopic__sub">{progressText(progress, topic)}</span>
                </span>
                {progress !== null ? <Meter value={progress} label={`${Math.round(progress * 100)}% (sample)`} /> : null}
                <ArrowRight className="ltopic__go" width={16} height={16} strokeWidth={2} aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}
