"use client";

import { planTag } from "@/data/learner-access";
import type { SupportingMaterial } from "@/data/assessment/model";
import type { TopicQuestion } from "@/data/learning/model";
import type { TopicLinks } from "@/lib/assessment/results";
import { useExamAttempt } from "@/lib/assessment/store";
import { findTestDefinition, startRetry } from "@/lib/assessment/test-store";
import type { ExamAttempt } from "@/lib/assessment/attempt";
import { useStudyOwner } from "@/lib/owner";
import { useHydrated } from "@/lib/tab-store";
import { BookOpen, CirclePlay, Layers, ListChecks, NotebookText, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, type ReactNode } from "react";
import { ExamShell, ExamWorkspace, type ExamSettings } from "./exam-workspace";
import { useExamContent, type ExamSubjectContent } from "./use-exam-content";

/*
 * The assessment route's client side (Phase 1B.8): finds the attempt in this tab, checks that it
 * belongs to the student who is signed in (one synthetic account never sees another's), loads its
 * questions, and opens the exam or the review. The review actions link only to resources that exist.
 */

export interface MockSettings extends ExamSettings {
  readonly id: string;
}

export interface QuestionVideoLink {
  readonly href: string;
  readonly title: string;
}

export interface AssessmentContext {
  readonly subjectKey: string;
  readonly subjectLabel: string;
  readonly subjectHref: string;
  readonly mocksHref: string;
  readonly testsHref: string;
  readonly content: ExamSubjectContent;
  readonly mocks: readonly MockSettings[];
  readonly topics: Readonly<Record<string, TopicLinks>>;
  /** Solution videos mapped to question ids (1B.6), where they open. */
  readonly videos: Readonly<Record<string, QuestionVideoLink>>;
}

function settingsFor(attempt: ExamAttempt, ctx: AssessmentContext, owner: string, questions: ReadonlyMap<string, TopicQuestion> | null): ExamSettings {
  const mock = ctx.mocks.find((entry) => entry.id === attempt.assessment.id);
  if (mock) return mock;
  const stored = findTestDefinition(owner, attempt.assessment.id);
  if (stored) return { calculator: stored.calculator, instructions: stored.instructions, materials: stored.materials as readonly SupportingMaterial[], warnings: stored.warnings };
  // The definition was cleared from this tab: the questions' own settings, and no materials.
  const calculator = questions ? attempt.questions.some((q) => questions.get(q.id)?.calculator) : false;
  return { calculator, instructions: ["Answer every question, then submit to mark and review."], materials: [], warnings: [600, 300, 60] };
}

export function AssessmentPage({ ctx }: { ctx: AssessmentContext }) {
  const params = useSearchParams();
  const id = params.get("attempt");
  const hydrated = useHydrated();
  const { owner } = useStudyOwner();
  const attempt = useExamAttempt(id);

  if (!hydrated) return <ExamShell title="Opening your exam" back={ctx.mocksHref} />;
  if (!attempt || attempt.owner !== owner || attempt.subjectKey !== ctx.subjectKey) {
    return (
      <ExamShell title="Exam not found" back={ctx.mocksHref}>
        <div className="lpw-state">
          <h1 className="lgate__title">This attempt isn&rsquo;t in this tab</h1>
          <p>Exam attempts are kept in this browser tab only, for the account that started them. Closing the tab clears them, and another account&rsquo;s attempts are never shown.</p>
          <div className="ph__ctas">
            <Link className="btn btn--primary btn--md" href={ctx.mocksHref}>
              Mock exams
            </Link>
            <Link className="btn btn--neutral btn--md" href={ctx.testsHref}>
              Custom tests
            </Link>
          </div>
        </div>
      </ExamShell>
    );
  }
  return <Loaded key={attempt.id} attempt={attempt} ctx={ctx} owner={owner} />;
}

function Loaded({ attempt, ctx, owner }: { attempt: ExamAttempt; ctx: AssessmentContext; owner: string }) {
  const router = useRouter();
  const { content, retry } = useExamContent(attempt.questions, ctx.content);
  const questions = content.status === "ready" ? content.questions : null;
  const settings = useMemo(() => settingsFor(attempt, ctx, owner, questions), [attempt, ctx, owner, questions]);

  if (content.status === "loading") return <ExamShell title={attempt.assessment.title} back={ctx.mocksHref} />;
  if (content.status === "error") {
    return (
      <ExamShell title={attempt.assessment.title} back={ctx.mocksHref}>
        <div className="lpw-state" role="alert">
          <h1 className="lgate__title">The questions didn&rsquo;t load</h1>
          <p>
            {attempt.status === "in-progress" && attempt.timer.limitMs !== null
              ? "Your answers are saved in this tab. The timer is still running, so try again now."
              : "Your answers are saved in this tab. Try again."}
          </p>
          <div className="ph__ctas">
            <button type="button" className="btn btn--primary btn--md" onClick={retry}>
              Try again
            </button>
          </div>
        </div>
      </ExamShell>
    );
  }

  const actionsFor = (question: TopicQuestion, index: number, current: ExamAttempt, assist: ReactNode): ReactNode => {
    const links = ctx.topics[question.topicId];
    const video = ctx.videos[question.id];
    const row: { key: string; node: ReactNode }[] = [];
    if (links?.note) row.push({ key: "note", node: <Link className="mq-textbtn" href={links.note}><NotebookText width={16} height={16} strokeWidth={2} aria-hidden="true" />Read the {links.name} note</Link> });
    if (video) row.push({ key: "video", node: <Link className="mq-textbtn" href={video.href}><CirclePlay width={16} height={16} strokeWidth={2} aria-hidden="true" />Watch the solution<span className="tag tag--accent">{planTag("solving-videos")}</span></Link> });
    if (links?.cards) row.push({ key: "cards", node: <Link className="mq-textbtn" href={links.cards}><Layers width={16} height={16} strokeWidth={2} aria-hidden="true" />Review {links.name} flashcards</Link> });
    if (links?.mcq) row.push({ key: "mcq", node: <Link className="mq-textbtn" href={links.mcq}><ListChecks width={16} height={16} strokeWidth={2} aria-hidden="true" />Practise {links.name} MCQs</Link> });
    if (links?.practice) row.push({ key: "practice", node: <Link className="mq-textbtn" href={links.practice}><BookOpen width={16} height={16} strokeWidth={2} aria-hidden="true" />Practise {links.name} questions</Link> });
    return (
      <div className="lpq__help xq-actions">
        <p className="lpq__help-h">
          Learn from this question<span className="sr-only"> {index + 1}</span>
        </p>
        <div className="lpq__help-row">
          {row.map((item) => (
            <span key={item.key}>{item.node}</span>
          ))}
          {assist}
          <button
            type="button"
            className="mq-textbtn"
            onClick={() => {
              const next = startRetry({
                source: current,
                which: "question",
                questionIds: [current.questions[index]!.id],
                syllabusVersion: ctx.content.syllabusVersion,
                calculator: settings.calculator,
                from: null,
              });
              if (next) router.push(`${window.location.pathname}?attempt=${encodeURIComponent(next.id)}`);
            }}
          >
            <RotateCcw width={16} height={16} strokeWidth={2} aria-hidden="true" />
            Retry this question<span className="sr-only"> (question {index + 1})</span>
          </button>
        </div>
        <p className="lpq__planned-note">Retrying opens a separate practice attempt. This exam&rsquo;s answers and marks stay exactly as submitted.</p>
      </div>
    );
  };

  const linksFor = (topicId: string) => {
    const links = ctx.topics[topicId];
    return {
      note: links?.note ?? undefined,
      flashcards: links?.cards ?? undefined,
      questions: links?.practice ?? undefined,
      mcq: links?.mcq ?? undefined,
      videos: links?.video ?? undefined,
    };
  };

  return (
    <ExamWorkspace
      attempt={attempt}
      content={content}
      settings={settings}
      subjectLabel={ctx.subjectLabel}
      review={{ actionsFor, topicName: (topicId) => ctx.topics[topicId]?.name ?? "This topic" }}
      assist={{ subjectKey: ctx.subjectKey, syllabusVersion: ctx.content.syllabusVersion, linksFor }}
    />
  );
}
