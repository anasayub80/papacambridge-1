import { isBoardSlug } from "@/data/boards";
import { getSubject } from "@/data/curriculum";
import { routes } from "@/lib/routes";
import { notFound, permanentRedirect } from "next/navigation";

type Props = PageProps<"/learn/subjects/[board]/[qualification]/[subject]/mcq">;

/**
 * Retired learner copy of a subject's multiple-choice practice (owner brief, 14 Dec 2026): every
 * visitor uses the canonical public page, so older links move there.
 */
export default async function LearnerSubjectMcqPage({ params }: Props) {
  const { board, qualification, subject } = await params;
  if (!isBoardSlug(board) || !getSubject(board, qualification, subject)) notFound();
  permanentRedirect(routes.mcqSubject(board, qualification, subject));
}
