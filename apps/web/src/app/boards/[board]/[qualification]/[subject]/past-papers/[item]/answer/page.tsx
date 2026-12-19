import { PaperAnswerWorkspace } from "@/components/papers/answer/answer-workspace";
import { getBoardBySlug, isBoardSlug } from "@/data/boards";
import { getQualification, getSubject } from "@/data/curriculum";
import { subjectKey } from "@/data/learner";
import { INTERACTIVE_PAPERS, loadInteractivePaper } from "@/data/papers/interactive/catalog";
import { aiMarkingProductsFor } from "@/data/products";
import { findPastPaperItem, getPastPapers, paperHeading, seriesLabel } from "@/data/past-papers";
import { safeReturnPath } from "@/lib/pro-links";
import { routes } from "@/lib/routes";
import { formatVariantLabel, solvedSeriesLabel } from "@/lib/yearly-solved-papers/model";
import { getSolvedPaper } from "@/lib/yearly-solved-papers/store";
import { solvedPaperToInteractive } from "@/lib/yearly-solved-papers/to-interactive";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import "@/app/content.css";
import "@/app/mcq/mcq.css";
import "@/app/mcq/[board]/[qualification]/[subject]/solve/solver.css";
import "@/app/learn/learning.css";
import "../workspace.css";
import "./answer.css";
import "../../../yearly-solved-papers/[item]/solved.css";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";

/*
 * Answering a past paper online: serves both the retyped synthetic sample paper (option B
 * prototype) and any actual Yearly Solved Past Paper loaded dynamically from `subjects/` JSON
 * files (showing answer-writing fields under each question and revealing the provided worked
 * solution + self-marking on Check).
 */

export const dynamic = "force-dynamic";

type Props = PageProps<"/boards/[board]/[qualification]/[subject]/past-papers/[item]/answer">;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Full window, like the reader: draw under notches and shrink with the on-screen keyboard. */
export const viewport: Viewport = {
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

async function resolve(boardParam: string, qualificationParam: string, subjectParam: string, itemParam: string) {
  if (!isBoardSlug(boardParam)) return null;
  const qualification = getQualification(boardParam, qualificationParam);
  const subject = getSubject(boardParam, qualificationParam, subjectParam);
  if (!qualification || !subject) return null;
  const board = getBoardBySlug(boardParam);
  const collection = getPastPapers(subject);
  const item = collection ? findPastPaperItem(collection, itemParam) : null;

  // 1. Existing retyped synthetic sample interactive paper (e.g. Mathematics 0580 Paper 42)
  if (collection && item?.type === "paper") {
    const paper = await loadInteractivePaper(subjectKey(boardParam, qualificationParam, subjectParam), itemParam);
    if (paper) {
      return { kind: "sample" as const, board, qualification, subject, collection, item, paper };
    }
  }

  // 2. Actual supplied paper loaded from `subjects/` JSON
  const solvedDoc = getSolvedPaper(boardParam, qualificationParam, subjectParam, itemParam);
  if (!solvedDoc) return null;
  const bundle = solvedPaperToInteractive(solvedDoc);
  return {
    kind: "actual" as const,
    board,
    qualification,
    subject,
    collection,
    item: item?.type === "paper" ? item : null,
    solvedDoc,
    bundle,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject, item } = await params;
  const found = await resolve(board, qualification, subject, item);
  if (!found) return NOT_FOUND_METADATA;
  if (found.kind === "actual") {
    const { meta } = found.solvedDoc;
    return {
      title: `Solve online · ${meta.subject} ${meta.syllabus_code}/${meta.component} ${solvedSeriesLabel(meta.session, meta.year)}`,
      robots: { index: false },
    };
  }
  const code = found.subject.code ? ` ${found.subject.code}` : "";
  return {
    title: `Answer online · ${found.subject.name}${code} ${seriesLabel(found.item.group)}`,
    robots: { index: false },
  };
}

export default async function PaperAnswerPage({ params, searchParams }: Props) {
  const { board: b, qualification: q, subject: s, item: i } = await params;
  const query = await searchParams;
  const found = await resolve(b, q, s, i);
  if (!found) notFound();
  const from = safeReturnPath(first(query.from) ?? null);
  const code = found.subject.code ? ` ${found.subject.code}` : "";

  if (found.kind === "actual") {
    const { board, qualification, subject, solvedDoc, bundle } = found;
    const { meta } = solvedDoc;
    const listHref = routes.yearlySolvedPapers(board.slug, qualification.slug, subject.slug);
    const solvedPaperHref = routes.yearlySolvedPaper(board.slug, qualification.slug, subject.slug, i);
    const readerHref = found.item
      ? routes.paper(board.slug, qualification.slug, subject.slug, i)
      : routes.pastPapers(board.slug, qualification.slug, subject.slug);
    const variantLabel = formatVariantLabel(meta.variant_or_tier);
    const paperLabel = `${solvedSeriesLabel(meta.session, meta.year)} · Paper ${meta.component}${variantLabel ? ` · ${variantLabel}` : ""}`;
    return (
      <PaperAnswerWorkspace
        paper={bundle.paper}
        solvedSolutions={bundle.solutions}
        solvedScheme={bundle.scheme}
        gaps={solvedDoc.gaps}
        referencePages={solvedDoc.referencePages ?? []}
        ctx={{
          subjectLabel: `${subject.name}${code}`,
          paperLabel,
          readerHref,
          backHref: from ?? listHref,
          backLabel: from ? "the previous page" : `${subject.name} solved papers`,
          progressHref: routes.learnSubjectProgress(board.slug, qualification.slug, subject.slug),
          isActualPaper: true,
          solvedPaperHref,
        }}
        attemptParam={first(query.attempt) ?? null}
        partParam={first(query.part) ?? null}
      />
    );
  }

  const readerHref = routes.paper(found.board.slug, found.qualification.slug, found.subject.slug, i);
  const paper = found.item.type === "paper" ? found.item.paper : null;
  // Products whose purchase includes AI marking for this paper (owner brief §4, 14 Dec 2026).
  const listed = INTERACTIVE_PAPERS.find((entry) => entry.id === found.paper.id);
  return (
    <PaperAnswerWorkspace
      paper={found.paper}
      ctx={{
        subjectLabel: `${found.subject.name}${code}`,
        paperLabel: `${seriesLabel(found.item.group)}${paper ? ` · ${paperHeading(found.collection, paper)}` : ""}`,
        readerHref,
        backHref: from ?? readerHref,
        backLabel: from ? "the previous page" : "the paper",
        progressHref: routes.learnSubjectProgress(found.board.slug, found.qualification.slug, found.subject.slug),
        aiMarkingProducts: listed ? aiMarkingProductsFor(listed) : [],
      }}
      attemptParam={first(query.attempt) ?? null}
      partParam={first(query.part) ?? null}
    />
  );
}
