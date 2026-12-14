import { isBoardSlug } from "@/data/boards";
import { getSubject } from "@/data/curriculum";
import { routes } from "@/lib/routes";
import { notFound, permanentRedirect } from "next/navigation";

type Props = PageProps<"/learn/subjects/[board]/[qualification]/[subject]/papers">;

/**
 * Retired learner copy of a subject's past papers (owner brief, 14 Dec 2026): signed-in students
 * use the same canonical public listing as every visitor, so older links move there with their
 * filters (`?year=…`).
 */
export default async function LearnerSubjectPapersPage({ params, searchParams }: Props) {
  const { board, qualification, subject } = await params;
  if (!isBoardSlug(board) || !getSubject(board, qualification, subject)) notFound();
  const query = Object.fromEntries(Object.entries(await searchParams).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]));
  permanentRedirect(routes.pastPapers(board, qualification, subject, query));
}
