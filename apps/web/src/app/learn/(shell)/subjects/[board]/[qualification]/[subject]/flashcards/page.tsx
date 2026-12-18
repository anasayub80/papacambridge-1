import { SubjectDecks } from "@/components/learning/flashcards/subject-decks";
import { isBoardSlug } from "@/data/boards";
import { getQualification, getSubject } from "@/data/curriculum";
import { subjectKey, subjectLabel } from "@/data/learner";
import { flashcardCatalog, subjectFlashcards } from "@/data/learning/flashcard-catalog";
import { routes } from "@/lib/routes";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import "../../../../../../library.css";

type Props = PageProps<"/learn/subjects/[board]/[qualification]/[subject]/flashcards">;

/** Prerendered for every subject with decks; any other subject renders on demand and says it has none. */
export const dynamicParams = true;

export function generateStaticParams() {
  return flashcardCatalog().map((entry) => ({ board: entry.board, qualification: entry.qualification.slug, subject: entry.subject.slug }));
}

function resolve(board: string, qualification: string, slug: string) {
  if (!isBoardSlug(board) || !getQualification(board, qualification)) return null;
  const subject = getSubject(board, qualification, slug);
  return subject ? { board, qualification, subject, key: subjectKey(board, qualification, subject.slug) } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject } = await params;
  const found = resolve(board, qualification, subject);
  return { title: found ? `Flashcards · ${subjectLabel(found.subject)}` : "Flashcards" };
}

/**
 * A subject's flashcards (owner brief, 17 Dec 2026): its decks, one per topic, with the student's
 * progress, between the Flashcards page or the subject page and the 1B.4 study screen.
 */
export default async function SubjectFlashcardsPage({ params }: Props) {
  const { board, qualification, subject } = await params;
  const found = resolve(board, qualification, subject);
  if (!found) notFound();
  const data = subjectFlashcards(found.key);
  if (!data) {
    return (
      <div className="lpage">
        <div className="lempty">
          <h1 className="lempty__title">No flashcards for {subjectLabel(found.subject)} yet</h1>
          <p className="lempty__text">The prototype has sample decks for some subjects only. Notes, questions and past papers are on the subject page.</p>
          <div className="lempty__action">
            <Link className="btn btn--primary btn--sm" href={routes.learnSubject(found.board, found.qualification, found.subject.slug)}>
              Open {subjectLabel(found.subject)}
            </Link>
            <Link className="btn btn--neutral btn--sm" href={routes.learnFlashcardDecks({ board: found.board, qualification: found.qualification })}>
              Subjects with flashcards
            </Link>
          </div>
        </div>
      </div>
    );
  }
  return <SubjectDecks entry={data.entry} cardIds={data.cardIds} withoutDecks={data.withoutDecks} />;
}
