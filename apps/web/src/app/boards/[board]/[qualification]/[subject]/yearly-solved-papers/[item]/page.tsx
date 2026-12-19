import { SolvedPaperWorkspace } from "@/components/papers/solved/solved-workspace";
import { getBoardBySlug, isBoardSlug } from "@/data/boards";
import { getQualification, getSubject } from "@/data/curriculum";
import { findPastPaperItem, getPastPapers } from "@/data/past-papers";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";
import { safeReturnPath } from "@/lib/pro-links";
import { routes } from "@/lib/routes";
import { solvedSeriesLabel } from "@/lib/yearly-solved-papers/model";
import { getSolvedPaper, getSolvedPapersForSubject } from "@/lib/yearly-solved-papers/store";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import "@/app/content.css";
import "../../past-papers/[item]/workspace.css";
import "../../past-papers/[item]/answer/answer.css";
import "./solved.css";

export const dynamic = "force-dynamic";

type Props = PageProps<"/boards/[board]/[qualification]/[subject]/yearly-solved-papers/[item]">;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export const viewport: Viewport = {
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

function resolve(boardParam: string, qualificationParam: string, subjectParam: string, itemParam: string) {
  if (!isBoardSlug(boardParam)) return null;
  const qualification = getQualification(boardParam, qualificationParam);
  const subject = getSubject(boardParam, qualificationParam, subjectParam);
  if (!qualification || !subject) return null;
  const paper = getSolvedPaper(boardParam, qualificationParam, subjectParam, itemParam);
  if (!paper) return null;
  return { board: getBoardBySlug(boardParam), qualification, subject, paper };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject, item } = await params;
  const found = resolve(board, qualification, subject, item);
  if (!found) return NOT_FOUND_METADATA;
  const { meta } = found.paper;
  const series = solvedSeriesLabel(meta.session, meta.year);
  return {
    title: `${meta.subject} ${meta.syllabus_code}/${meta.component} Solved Paper · ${series}`,
    description: `Yearly solved past paper for ${meta.board} ${meta.qualification} ${meta.subject} ${meta.syllabus_code} Paper ${meta.component} (${series}).`,
    robots: { index: false },
  };
}

export default async function YearlySolvedPaperPage({ params, searchParams }: Props) {
  const { board: b, qualification: q, subject: s, item: i } = await params;
  const query = await searchParams;
  const found = resolve(b, q, s, i);
  if (!found) notFound();

  const { board, qualification, subject, paper } = found;
  const listHref = routes.yearlySolvedPapers(board.slug, qualification.slug, subject.slug);
  const productHref = routes.product(paper.summary.productSlug);
  const from = safeReturnPath(first(query.from) ?? null);

  // Check if the matching past paper exists in the reader listing so we can link "Past paper" cleanly.
  const collection = getPastPapers(subject);
  const matchingItem = collection ? findPastPaperItem(collection, paper.summary.paperSlug) : null;
  const readerHref =
    matchingItem?.type === "paper"
      ? routes.paper(board.slug, qualification.slug, subject.slug, paper.summary.paperSlug)
      : null;

  // Sibling papers in the same subject for smooth next/previous navigation.
  const siblings = getSolvedPapersForSubject(board.slug, qualification.slug, subject.slug);
  const currentIdx = siblings.findIndex((entry) => entry.paperSlug === paper.summary.paperSlug);
  const prevPaper = currentIdx > 0 ? (siblings[currentIdx - 1] ?? null) : null;
  const nextPaper = currentIdx >= 0 && currentIdx < siblings.length - 1 ? (siblings[currentIdx + 1] ?? null) : null;

  const code = subject.code ? ` ${subject.code}` : "";
  const solveOnlineHref = routes.paperAnswer(board.slug, qualification.slug, subject.slug, i, {
    from: routes.yearlySolvedPaper(board.slug, qualification.slug, subject.slug, i),
  });

  return (
    <SolvedPaperWorkspace
      paper={paper}
      ctx={{
        subjectLabel: `${subject.name}${code}`,
        backHref: from ?? listHref,
        backLabel: from ? "the previous page" : `${subject.name} solved papers`,
        listHref,
        productHref,
        readerHref,
        solveOnlineHref,
        prevPaper,
        nextPaper,
      }}
      partParam={first(query.part) ?? null}
    />
  );
}
