import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { McqSubjectPractice, groupByYear, mcqPracticeTopics } from "@/components/mcq/subject-practice";
import { getBoardBySlug, isBoardSlug } from "@/data/boards";
import { getBoardTerms, getQualification, getSubject } from "@/data/curriculum";
import { mcqPapersForSubject } from "@/data/mcq/catalog";
import { routes } from "@/lib/routes";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";

type Props = PageProps<"/mcq/[board]/[qualification]/[subject]">;

function resolve(boardParam: string, qualificationParam: string, subjectParam: string) {
  if (!isBoardSlug(boardParam)) return null;
  const qualification = getQualification(boardParam, qualificationParam);
  const subject = getSubject(boardParam, qualificationParam, subjectParam);
  if (!qualification || !subject) return null;
  return { board: getBoardBySlug(boardParam), qualification, subject };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject } = await params;
  const found = resolve(board, qualification, subject);
  if (!found) return NOT_FOUND_METADATA;
  const code = found.subject.code ? ` ${found.subject.code}` : "";
  return {
    title: `${found.subject.name}${code} multiple-choice practice · ${found.board.code} ${found.qualification.name}`,
    description: `Solve sample ${found.subject.name}${code} multiple-choice papers online, by year and series or by topic.`,
  };
}

export default async function McqSubjectPage({ params }: Props) {
  const { board: b, qualification: q, subject: s } = await params;
  const found = resolve(b, q, s);
  if (!found) notFound();
  const { board, qualification, subject } = found;
  const terms = getBoardTerms(board.slug);
  const papers = mcqPapersForSubject(subject);
  const code = subject.code ? ` ${subject.code}` : "";
  const from = routes.mcqSubject(board.slug, qualification.slug, subject.slug);
  const crumbs = [
    { label: "Home", href: "/" },
    { label: "Multiple-choice practice", href: routes.mcq() },
    { label: `${subject.name}${code}` },
  ];

  if (!papers.length) {
    return (
      <PageContainer>
        <PageIntro
          crumbs={crumbs}
          eyebrow={`${board.code} ${qualification.name}`}
          title={`${subject.name} multiple-choice practice`}
          description="No multiple-choice papers are prepared for online solving in this subject yet."
        />
        <div className="state mq-state">
          <p className="state__title">Nothing to solve online here yet</p>
          <p>You can still read this subject&rsquo;s sample past papers, or practise a subject that has prepared papers.</p>
          <div className="ph__ctas">
            <Link href={routes.pastPapers(board.slug, qualification.slug, subject.slug)} className="btn btn--md btn--outline">
              Read past papers
            </Link>
            <Link href={routes.mcq()} className="btn btn--md btn--neutral">
              All prepared subjects
            </Link>
          </div>
        </div>
        <PrototypeNote />
      </PageContainer>
    );
  }

  const groups = groupByYear(papers);

  return (
    <PageContainer>
      <PageIntro
        crumbs={crumbs}
        eyebrow={[`${board.code} ${qualification.name}`, subject.code && terms.codeTerm ? `${terms.codeTerm} ${subject.code}` : null].filter(Boolean).join(" · ")}
        title={`${subject.name} multiple-choice practice`}
        description={`${papers.length} prepared papers, ${Math.min(...papers.map((p) => p.year))}–${Math.max(...papers.map((p) => p.year))}. Free to solve in practice or exam mode, as often as you like.`}
      >
        <nav className="mq-jump" aria-label="Jump to a year">
          {groups.map(([year]) => (
            <a key={year} href={`#year-${year}`} className="pill-link pill-link--sm">
              {year}
            </a>
          ))}
          <a href="#by-topic" className="pill-link pill-link--sm">
            By topic
          </a>
        </nav>
      </PageIntro>

      <McqSubjectPractice board={board.slug} qualificationSlug={qualification.slug} subject={subject} papers={papers} topics={await mcqPracticeTopics(subject)} from={from} />

      <Link href={routes.subject(board.slug, qualification.slug, subject.slug)} className="pg__back">
        <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span>
          {subject.name}
          {code} resources
        </span>
      </Link>

      <PrototypeNote>
        Prototype: the papers listed are synthetic samples attached to sample past papers, and every
        question is original sample content, not a real exam question.
      </PrototypeNote>
    </PageContainer>
  );
}
