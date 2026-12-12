import { ContinueAttempts } from "@/components/mcq/hub-sections";
import { PaperRow } from "@/components/mcq/paper-row";
import { McqReviewLink } from "@/components/mcq/review-link";
import type { BoardSlug } from "@/data/boards";
import type { Subject } from "@/data/curriculum";
import { subjectKey } from "@/data/learner";
import type { McqPaperMeta } from "@/data/mcq/model";
import { mcqTopicRows } from "@/data/mcq/topics";
import { mcqReviewHref } from "@/lib/mcq-review";
import { routes } from "@/lib/routes";
import { Bookmark, ChevronRight, FileText, ListChecks, RotateCcw, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export type McqPracticeTopic = Awaited<ReturnType<typeof mcqTopicRows>>[number];

/** The subject's topics that have prepared questions (loaded by the page, then passed in). */
export async function mcqPracticeTopics(subject: Subject): Promise<McqPracticeTopic[]> {
  return (await mcqTopicRows(subject)).filter((topic) => topic.questions > 0);
}

/** Papers by year, then by series, newest first as listed. */
export function groupByYear(papers: readonly McqPaperMeta[]) {
  const years = new Map<number, Map<string, McqPaperMeta[]>>();
  for (const meta of papers) {
    const sessions = years.get(meta.year) ?? new Map<string, McqPaperMeta[]>();
    sessions.set(meta.sessionLabel, [...(sessions.get(meta.sessionLabel) ?? []), meta]);
    years.set(meta.year, sessions);
  }
  return [...years.entries()];
}

/** A review row: a plain link, or (`review`) an MCQ review link that follows the account (Q6). */
function Row({ icon: Icon, title, sub, href, review }: { icon: LucideIcon; title: string; sub: string; href: string; review?: { kind: "mistakes" | "saved"; subjectKey: string } }) {
  const body: ReactNode = (
    <>
      <Icon className="row-link__ic" width={20} height={20} strokeWidth={2} aria-hidden="true" />
      <span className="row-link__txt">
        <span className="row-link__title">{title}</span>
        <span className="row-link__sub">{sub}</span>
      </span>
      <ChevronRight className="runs__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
    </>
  );
  return (
    <li>
      {review ? (
        <McqReviewLink kind={review.kind} subjectKey={review.subjectKey} className="row-link">
          {body}
        </McqReviewLink>
      ) : (
        <Link href={href} className="row-link">
          {body}
        </Link>
      )}
    </li>
  );
}

export interface McqSubjectPracticeProps {
  board: BoardSlug;
  qualificationSlug: string;
  subject: Subject;
  papers: readonly McqPaperMeta[];
  /** From `mcqPracticeTopics`: topics with prepared questions. */
  topics: McqPracticeTopic[];
  /** The page this one is: papers, topic sets and attempts return here. */
  from: string;
  /** In the learner area, review and paper links stay there (1B.11E). */
  learner?: boolean;
}

/**
 * One subject's multiple-choice practice (Phase 1B.3, shared since 1B.11E): unfinished attempts,
 * the papers by year and series, topic sets, then review links. The public page and the
 * learner-area page render this same component, so there is one content system.
 */
export function McqSubjectPractice({ board, qualificationSlug, subject, papers, topics, from, learner = false }: McqSubjectPracticeProps) {
  const key = subjectKey(board, qualificationSlug, subject.slug);
  const groups = groupByYear(papers);
  // In the learner area review links go straight there; on the public page they follow the account.
  const review = (kind: "mistakes" | "saved") => (learner ? { href: mcqReviewHref(kind, true, key) } : { href: mcqReviewHref(kind, false, key), review: { kind, subjectKey: key } });
  const papersHref = learner ? routes.learnSubjectPapers(board, qualificationSlug, subject.slug) : routes.pastPapers(board, qualificationSlug, subject.slug);

  return (
    <>
      <ContinueAttempts from={from} />

      {groups.map(([year, sessions]) => (
        <section key={year} id={`year-${year}`} className="pg__block mq-year" aria-labelledby={`year-${year}-heading`}>
          <h2 id={`year-${year}-heading`} className="pg-h2">
            {year}
          </h2>
          {[...sessions.entries()].map(([session, list]) => (
            <div key={session} className="mq-series">
              <h3 className="mq-series__title">
                {session} {year}
              </h3>
              <ul className="mq-rows">
                {list.map((meta) => (
                  <PaperRow key={meta.id} meta={meta} headingLevel={4} from={from} />
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}

      <section id="by-topic" className="pg__block" aria-labelledby="by-topic-heading">
        <h2 id="by-topic-heading" className="pg-h2">
          Practise by topic
        </h2>
        <p className="pg-sub mq-sub">Up to 20 questions on one topic, taken from the prepared papers.</p>
        <ul className="rows">
          {topics.map((topic) => (
            <li key={topic.id}>
              <Link href={routes.mcqPractice(board, qualificationSlug, subject.slug, { set: "topic", topic: topic.id, from })} className="row-link">
                <ListChecks className="row-link__ic" width={20} height={20} strokeWidth={2} aria-hidden="true" />
                <span className="row-link__txt">
                  <span className="row-link__title">
                    {topic.order}. {topic.name}
                  </span>
                  <span className="row-link__sub">{topic.questions} prepared questions</span>
                </span>
                <ChevronRight className="runs__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="pg__block" aria-labelledby="mq-improve-heading">
        <h2 id="mq-improve-heading" className="pg-h2">
          Improve
        </h2>
        <ul className="rows">
          <Row icon={RotateCcw} title={`Mistakes in ${subject.name}`} sub="Practise the questions you got wrong until you get them right twice in a row" {...review("mistakes")} />
          <Row icon={Bookmark} title="Saved questions" sub="Questions you saved while solving" {...review("saved")} />
          <Row icon={FileText} title="Read past papers" sub="Question papers and mark schemes in the reader" href={papersHref} />
        </ul>
      </section>
    </>
  );
}
