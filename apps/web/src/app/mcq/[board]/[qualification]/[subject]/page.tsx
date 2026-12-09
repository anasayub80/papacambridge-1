import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { ContinueAttempts } from "@/components/mcq/hub-sections";
import { PaperRow } from "@/components/mcq/paper-row";
import { getBoardBySlug, isBoardSlug } from "@/data/boards";
import { getBoardTerms, getQualification, getSubject } from "@/data/curriculum";
import { subjectKey } from "@/data/learner";
import { mcqPapersForSubject } from "@/data/mcq/catalog";
import type { McqPaperMeta } from "@/data/mcq/model";
import { mcqTopicRows } from "@/data/mcq/topics";
import { routes } from "@/lib/routes";
import { ArrowLeft, Bookmark, ChevronRight, FileText, ListChecks, RotateCcw } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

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
  if (!found) return {};
  const code = found.subject.code ? ` ${found.subject.code}` : "";
  return {
    title: `${found.subject.name}${code} multiple-choice practice · ${found.board.code} ${found.qualification.name}`,
    description: `Solve sample ${found.subject.name}${code} multiple-choice papers online, by year and series or by topic.`,
  };
}

function groupByYear(papers: readonly McqPaperMeta[]) {
  const years = new Map<number, Map<string, McqPaperMeta[]>>();
  for (const meta of papers) {
    const sessions = years.get(meta.year) ?? new Map<string, McqPaperMeta[]>();
    sessions.set(meta.sessionLabel, [...(sessions.get(meta.sessionLabel) ?? []), meta]);
    years.set(meta.year, sessions);
  }
  return [...years.entries()];
}

export default async function McqSubjectPage({ params }: Props) {
  const { board: b, qualification: q, subject: s } = await params;
  const found = resolve(b, q, s);
  if (!found) notFound();
  const { board, qualification, subject } = found;
  const terms = getBoardTerms(board.slug);
  const key = subjectKey(board.slug, qualification.slug, subject.slug);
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
  const topics = (await mcqTopicRows(subject)).filter((topic) => topic.questions > 0);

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
              <Link href={routes.mcqPractice(board.slug, qualification.slug, subject.slug, { set: "topic", topic: topic.id })} className="row-link">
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
          <li>
            <Link href={routes.mcqMistakes({ subject: key })} className="row-link">
              <RotateCcw className="row-link__ic" width={20} height={20} strokeWidth={2} aria-hidden="true" />
              <span className="row-link__txt">
                <span className="row-link__title">Mistakes in {subject.name}</span>
                <span className="row-link__sub">Practise the questions you got wrong until you get them right twice in a row</span>
              </span>
              <ChevronRight className="runs__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
            </Link>
          </li>
          <li>
            <Link href={routes.mcqSaved()} className="row-link">
              <Bookmark className="row-link__ic" width={20} height={20} strokeWidth={2} aria-hidden="true" />
              <span className="row-link__txt">
                <span className="row-link__title">Saved questions</span>
                <span className="row-link__sub">Questions you saved while solving</span>
              </span>
              <ChevronRight className="runs__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
            </Link>
          </li>
          <li>
            <Link href={routes.pastPapers(board.slug, qualification.slug, subject.slug)} className="row-link">
              <FileText className="row-link__ic" width={20} height={20} strokeWidth={2} aria-hidden="true" />
              <span className="row-link__txt">
                <span className="row-link__title">Read past papers</span>
                <span className="row-link__sub">Question papers and mark schemes in the reader</span>
              </span>
              <ChevronRight className="runs__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
            </Link>
          </li>
        </ul>
      </section>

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
