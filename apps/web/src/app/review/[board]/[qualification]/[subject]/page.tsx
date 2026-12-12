import { PageContainer, PageIntro } from "@/components/discovery/page-intro";
import { ReviewNotice } from "@/components/content-review/provenance";
import { sectionMarks } from "@/lib/content/model";
import { contentReviewEnabled } from "@/lib/content/review";
import { subjectContent } from "@/lib/content/store";
import { routes } from "@/lib/routes";
import { resolveSubject, subjectCrumbs, subjectEyebrow, subjectLabel } from "@/lib/subject-page";
import { BookOpen, ChevronRight, FileCheck2, FileText, ListChecks } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import "../../../review.css";

type Props = { params: Promise<{ board: string; qualification: string; subject: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject } = await params;
  const found = contentReviewEnabled() ? resolveSubject(board, qualification, subject) : null;
  return { title: found ? `Review copy · ${subjectLabel(found.subject)}` : "Not found", robots: { index: false, follow: false } };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * The subject's imported content in local review mode: paper packs, notes and solved answers, each
 * opening its reader. Outside review mode, or with nothing imported, the page does not exist.
 */
export default async function ContentReviewPage({ params }: Props) {
  const { board: b, qualification: q, subject: s } = await params;
  const found = contentReviewEnabled() ? resolveSubject(b, q, s) : null;
  const content = found ? subjectContent(found.board.slug, found.qualification.slug, found.subject.slug) : null;
  if (!found || !content) notFound();
  const { board, qualification, subject } = found;
  const href = (item: string) => routes.contentReview(board.slug, qualification.slug, subject.slug, item);

  const groups = [
    ...content.packs.map((pack) => ({
      id: pack.id,
      title: pack.title,
      Icon: FileText,
      rows: pack.papers.map((paper) => ({
        href: href(paper.id),
        title: paper.label,
        sub: [
          plural(paper.pages, "page"),
          paper.sections.map((section) => `${section.title}: ${plural(section.questions.length, "question")}, ${plural(sectionMarks(section), "mark")}`).join(" · "),
          "with mark schemes",
        ].join(" · "),
      })),
    })),
    {
      id: "notes",
      title: "Revision notes",
      Icon: BookOpen,
      rows: content.notes.map((note) => ({
        href: href(note.topicId.replace(/^imported\./, "")),
        title: note.title,
        sub: `${plural(note.sections.length, "section")} · one topic only`,
      })),
    },
    ...(["topical", "yearly"] as const).map((kind) => ({
      id: `solved-${kind}`,
      title: kind === "topical" ? "Topical solved answers" : "Yearly solved answers",
      Icon: kind === "topical" ? ListChecks : FileCheck2,
      rows: content.solved
        .filter((set) => set.kind === kind)
        .map((set) => ({
          href: href(set.id),
          title: set.kind === "topical" ? (set.topic ?? set.title) : set.title,
          sub: `${plural(set.parts.length, "answer")} · ${plural(set.totalMarks, "mark")} · answers only, no question text`,
        })),
    })),
  ].filter((group) => group.rows.length);

  return (
    <PageContainer>
      <PageIntro
        crumbs={subjectCrumbs(found, [{ label: "Review copy" }])}
        eyebrow={`${subjectEyebrow(found)} · Content review`}
        title={`${subjectLabel(subject)}: imported content`}
        description="Everything imported from the owner's files for this subject, as it will be checked before anything is published."
      >
        <ReviewNotice />
      </PageIntro>

      {groups.map((group) => (
        <section key={group.id} className="pg__block rv-group" aria-labelledby={`${group.id}-h`}>
          <h2 id={`${group.id}-h`} className="pg-h2">
            {group.title}
          </h2>
          <ul className="rows">
            {group.rows.map((row) => (
              <li key={row.href}>
                <Link href={row.href} className="row-link">
                  <group.Icon className="row-link__ic" width={20} height={20} strokeWidth={2} aria-hidden="true" />
                  <span className="row-link__txt">
                    <span className="row-link__title">
                      {row.title}
                      <span className="tag tag--amber">
                        <span className="sr-only">, </span>Review copy
                      </span>
                    </span>
                    <span className="row-link__sub">{row.sub}</span>
                  </span>
                  <ChevronRight className="runs__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </PageContainer>
  );
}
