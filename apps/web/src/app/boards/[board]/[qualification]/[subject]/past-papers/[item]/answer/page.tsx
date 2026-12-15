import { PaperAnswerWorkspace } from "@/components/papers/answer/answer-workspace";
import { getBoardBySlug, isBoardSlug } from "@/data/boards";
import { getQualification, getSubject } from "@/data/curriculum";
import { subjectKey } from "@/data/learner";
import { INTERACTIVE_PAPERS, loadInteractivePaper } from "@/data/papers/interactive/catalog";
import { aiMarkingProductsFor } from "@/data/products";
import { findPastPaperItem, getPastPapers, paperHeading, seriesLabel } from "@/data/past-papers";
import { safeReturnPath } from "@/lib/pro-links";
import { routes } from "@/lib/routes";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import "@/app/content.css";
import "@/app/mcq/mcq.css";
import "@/app/mcq/[board]/[qualification]/[subject]/solve/solver.css";
import "@/app/learn/learning.css";
import "../workspace.css";
import "./answer.css";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";

/*
 * Answering a retyped past paper online (option B prototype, owner decision 12 Dec 2026). Only
 * papers with typed content have this page; every other paper is 404 here and keeps its reader.
 * The server sends the paper's typed questions; the mark scheme loads only when a part is checked.
 */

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
  const collection = getPastPapers(subject);
  const item = collection ? findPastPaperItem(collection, itemParam) : null;
  if (!collection || item?.type !== "paper") return null;
  const paper = await loadInteractivePaper(subjectKey(boardParam, qualificationParam, subjectParam), itemParam);
  if (!paper) return null;
  return { board: getBoardBySlug(boardParam), qualification, subject, collection, item, paper };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject, item } = await params;
  const found = await resolve(board, qualification, subject, item);
  if (!found) return NOT_FOUND_METADATA;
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
  const readerHref = routes.paper(found.board.slug, found.qualification.slug, found.subject.slug, i);
  const from = safeReturnPath(first(query.from) ?? null);
  const code = found.subject.code ? ` ${found.subject.code}` : "";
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
