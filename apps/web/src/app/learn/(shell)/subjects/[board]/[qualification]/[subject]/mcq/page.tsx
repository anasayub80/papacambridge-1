import { EmptyNote, PageHead } from "@/components/learner/parts";
import { McqSubjectPractice, groupByYear, mcqPracticeTopics } from "@/components/mcq/subject-practice";
import { isBoardSlug } from "@/data/boards";
import { getQualification, getSubject } from "@/data/curriculum";
import { subjectLabel } from "@/data/learner";
import { mcqPapersForSubject } from "@/data/mcq/catalog";
import { routes } from "@/lib/routes";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import "@/app/mcq/mcq.css";

type Props = PageProps<"/learn/subjects/[board]/[qualification]/[subject]/mcq">;

function resolve(board: string, qualificationParam: string, slug: string) {
  if (!isBoardSlug(board)) return null;
  const qualification = getQualification(board, qualificationParam);
  const subject = getSubject(board, qualificationParam, slug);
  return qualification && subject ? { board, qualification, subject } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject } = await params;
  const found = resolve(board, qualification, subject);
  return { title: found ? `MCQ practice · ${subjectLabel(found.subject)}` : "MCQ practice" };
}

/**
 * One subject's multiple-choice practice in the learner area (1B.11E, owner decision Q2-A):
 * the same sections as the public page (`McqSubjectPractice`), inside the shell. Papers and
 * topic sets open the full-window solver, which returns here; review links stay in the
 * learner area.
 */
export default async function LearnerSubjectMcqPage({ params }: Props) {
  const { board, qualification: q, subject: slug } = await params;
  const found = resolve(board, q, slug);
  if (!found) notFound();
  const { qualification, subject } = found;
  const papers = mcqPapersForSubject(subject);
  const name = subjectLabel(subject);
  const title = `${subject.name} MCQ practice`;

  if (!papers.length) {
    return (
      <div className="lpage">
        <PageHead title={title} />
        <EmptyNote title={`No multiple-choice papers to solve online for ${name} yet`}>
          You can still read this subject&rsquo;s past papers.{" "}
          <Link href={routes.learnSubjectPapers(found.board, qualification.slug, subject.slug)}>Open past papers</Link>
        </EmptyNote>
      </div>
    );
  }

  const years = papers.map((paper) => paper.year);
  return (
    <div className="lpage lmcq">
      <PageHead
        title={title}
        lede={`${papers.length} prepared papers, ${Math.min(...years)}–${Math.max(...years)}. Solve in practice or exam mode, as often as you like.`}
      >
        <nav className="mq-jump" aria-label="Jump to a year">
          {groupByYear(papers).map(([year]) => (
            <a key={year} href={`#year-${year}`} className="pill-link pill-link--sm">
              {year}
            </a>
          ))}
          <a href="#by-topic" className="pill-link pill-link--sm">
            By topic
          </a>
        </nav>
      </PageHead>
      <McqSubjectPractice
        board={found.board}
        qualificationSlug={qualification.slug}
        subject={subject}
        papers={papers}
        topics={await mcqPracticeTopics(subject)}
        from={routes.learnSubjectMcq(found.board, qualification.slug, subject.slug)}
        learner
      />
    </div>
  );
}
