import { PageContainer, PageIntro } from "@/components/discovery/page-intro";
import { PaperView, type PaperViewMode } from "@/components/content-review/paper-view";
import { ReviewNotice, ReviewTags, SourcePanel } from "@/components/content-review/provenance";
import { partAnchor, SolvedView } from "@/components/content-review/solved-view";
import { NoteArticle, noteMinutes, sectionAnchor, SUMMARY_ID } from "@/components/learning/notes/note-article";
import { sectionMarks, type ImportedNote, type PaperDocument, type PaperPack, type SolvedSet } from "@/lib/content/model";
import { contentReviewEnabled } from "@/lib/content/review";
import { subjectContent } from "@/lib/content/store";
import { routes } from "@/lib/routes";
import { resolveSubject, subjectCrumbs, subjectEyebrow, subjectLabel, type ResolvedSubject } from "@/lib/subject-page";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import "../../../../../content.css";
import "../../../../review.css";

type Props = {
  params: Promise<{ board: string; qualification: string; subject: string; item: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const dynamic = "force-dynamic";

type Found =
  | { kind: "paper"; pack: PaperPack; paper: PaperDocument }
  | { kind: "note"; note: ImportedNote }
  | { kind: "solved"; set: SolvedSet };

function find(b: string, q: string, s: string, item: string): { subject: ResolvedSubject; found: Found } | null {
  if (!contentReviewEnabled()) return null;
  const subject = resolveSubject(b, q, s);
  const content = subject ? subjectContent(subject.board.slug, subject.qualification.slug, subject.subject.slug) : null;
  if (!subject || !content) return null;
  for (const pack of content.packs) {
    const paper = pack.papers.find((p) => p.id === item);
    if (paper) return { subject, found: { kind: "paper", pack, paper } };
  }
  const note = content.notes.find((n) => n.topicId === `imported.${item}`);
  if (note) return { subject, found: { kind: "note", note } };
  const set = content.solved.find((entry) => entry.id === item);
  return set ? { subject, found: { kind: "solved", set } } : null;
}

const titleOf = (found: Found) => (found.kind === "paper" ? found.paper.label : found.kind === "note" ? found.note.title : found.set.title);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject, item } = await params;
  const hit = find(board, qualification, subject, item);
  return { title: hit ? `Review copy · ${titleOf(hit.found)}` : "Not found", robots: { index: false, follow: false } };
}

const VIEWS: readonly { id: PaperViewMode; label: string }[] = [
  { id: "both", label: "Questions and mark schemes" },
  { id: "questions", label: "Questions only" },
  { id: "schemes", label: "Mark schemes only" },
];

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** One imported item in local review mode: a paper (as cropped source images), a note or solved answers. */
export default async function ContentReviewItemPage({ params, searchParams }: Props) {
  const { board: b, qualification: q, subject: s, item } = await params;
  const hit = find(b, q, s, item);
  if (!hit) notFound();
  const { subject: resolved, found } = hit;
  const { board, qualification, subject } = resolved;
  const overview = routes.contentReview(board.slug, qualification.slug, subject.slug);
  const crumbs = subjectCrumbs(resolved, [{ label: "Review copy", href: overview }, { label: titleOf(found) }]);
  const back = (
    <Link href={overview} className="pg__back">
      <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
      <span>All imported {subjectLabel(subject)} content</span>
    </Link>
  );

  if (found.kind === "paper") {
    const { paper, pack } = found;
    const requested = (await searchParams).view;
    const view: PaperViewMode = requested === "questions" || requested === "schemes" ? requested : "both";
    return (
      <PageContainer>
        <PageIntro crumbs={crumbs} eyebrow={`${subjectEyebrow(resolved)} · ${pack.title}`} title={paper.title}>
          <p className="rv-meta">
            <ReviewTags editorial={paper.editorial} />
          </p>
          <dl className="facts pg__facts">
            <div>
              <dt>Pages</dt>
              <dd>{paper.pages}</dd>
            </div>
            {paper.sections.map((section) => (
              <div key={section.title}>
                <dt>{section.title}</dt>
                <dd>
                  {plural(section.questions.length, "question")}, {plural(sectionMarks(section), "mark")}
                </dd>
              </div>
            ))}
          </dl>
          <ReviewNotice>
            The questions and mark schemes are images of the source pages, with no text alternative yet: a screen reader
            cannot read them.
          </ReviewNotice>
        </PageIntro>

        <div className="ndoc">
          <nav className="ndoc__toc" aria-labelledby="toc-heading">
            <p id="toc-heading" className="ndoc__toc-h">
              On this page
            </p>
            <ol>
              <li>
                <a href="#source">Source and rights</a>
              </li>
              {paper.sections.map((section, si) => (
                <li key={section.title}>
                  <a href={`#sec-${si + 1}`}>{section.title}</a>
                </li>
              ))}
            </ol>
          </nav>
          <article className="ndoc__body" aria-label={paper.label}>
            <div id="source" className="ndoc__sec">
              <SourcePanel editorial={paper.editorial}>
                <div>
                  <dt>Paper number</dt>
                  <dd>{paper.paper} (from the file name, not a confirmed component)</dd>
                </div>
                <div>
                  <dt>Marks per section</dt>
                  <dd>{paper.componentByMarks}</dd>
                </div>
                {paper.calculatorLine ? (
                  <div>
                    <dt>Cover instruction</dt>
                    <dd>{paper.calculatorLine}</dd>
                  </div>
                ) : null}
              </SourcePanel>
            </div>
            <nav className="rv-views" aria-label="Show">
              {VIEWS.map((option) => (
                <Link
                  key={option.id}
                  href={routes.contentReview(board.slug, qualification.slug, subject.slug, paper.id, { view: option.id === "both" ? null : option.id })}
                  className="pill-link"
                  aria-current={option.id === view ? "page" : undefined}
                  scroll={false}
                >
                  {option.label}
                </Link>
              ))}
            </nav>
            <PaperView paper={paper} view={view} />
          </article>
        </div>
        {back}
      </PageContainer>
    );
  }

  if (found.kind === "note") {
    const { note } = found;
    return (
      <PageContainer>
        <PageIntro crumbs={crumbs} eyebrow={`${subjectEyebrow(resolved)} · Revision note`} title={note.title}>
          <p className="rv-meta">
            <ReviewTags editorial={note.editorial} />
            <span className="sample-note">
              About {noteMinutes(note.sections)} min · {plural(note.sections.length, "section")}
            </span>
          </p>
          <ReviewNotice>
            Not matched to the app&rsquo;s topic list: no verified {subjectLabel(subject)} syllabus is loaded yet.
          </ReviewNotice>
        </PageIntro>
        <div className="ndoc">
          <nav className="ndoc__toc" aria-labelledby="toc-heading">
            <p id="toc-heading" className="ndoc__toc-h">
              On this page
            </p>
            <ol>
              {note.sections.map((section) => (
                <li key={section.id}>
                  <a href={`#${sectionAnchor("n-", section.id)}`}>{section.title}</a>
                </li>
              ))}
              {note.summary.length ? (
                <li>
                  <a href={`#${sectionAnchor("n-", SUMMARY_ID)}`}>Key points</a>
                </li>
              ) : null}
            </ol>
          </nav>
          <article className="ndoc__body" aria-label={`${note.title} notes`}>
            <SourcePanel editorial={note.editorial}>
              {note.sourceTopic ? (
                <div>
                  <dt>Syllabus line in the source</dt>
                  <dd>{note.sourceTopic}</dd>
                </div>
              ) : null}
            </SourcePanel>
            <NoteArticle note={note} number={1} />
          </article>
        </div>
        {back}
      </PageContainer>
    );
  }

  const { set } = found;
  return (
    <PageContainer>
      <PageIntro
        crumbs={crumbs}
        eyebrow={`${subjectEyebrow(resolved)} · ${set.kind === "topical" ? "Topical solved answers" : "Yearly solved answers"}`}
        title={set.kind === "topical" && set.topic ? set.topic : set.title}
      >
        <p className="rv-meta">
          <ReviewTags editorial={set.editorial} />
          <span className="sample-note">
            {plural(set.parts.length, "answer")} · {plural(set.totalMarks, "mark")}
            {set.topicPath ? ` · ${set.topicPath}` : ""}
          </span>
        </p>
        <ReviewNotice>
          The source holds answers only. The questions{set.paper?.code ? ` (${set.paper.code}, ${set.paper.session})` : ""} are
          not included, so a student would need the original paper beside it.
        </ReviewNotice>
      </PageIntro>
      <div className="ndoc">
        <nav className="ndoc__toc" aria-labelledby="toc-heading">
          <p id="toc-heading" className="ndoc__toc-h">
            Answers
          </p>
          <ol>
            {set.parts.map((part) => (
              <li key={part.id}>
                <a href={`#${partAnchor(part.id)}`}>Question {part.label}</a>
              </li>
            ))}
          </ol>
        </nav>
        <article className="ndoc__body" aria-label={set.title}>
          <SourcePanel editorial={set.editorial} />
          <SolvedView set={set} />
        </article>
      </div>
      {back}
    </PageContainer>
  );
}
