import { pluralTerm } from "@/components/discovery/resource-browse";
import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { BOARD_SLUGS, getBoardBySlug, isBoardSlug } from "@/data/boards";
import { courseBoards } from "@/data/course-list";
import { getBoardTerms, getQualifications, getSubjects } from "@/data/curriculum";
import { boardHasFlashcards } from "@/data/learning/flashcard-catalog";
import { hasPastPapers } from "@/data/past-papers";
import { productBoards } from "@/data/products";
import { getTimetable } from "@/data/timetables";
import { hasSyllabusPage } from "@/data/topics";
import { routes } from "@/lib/routes";
import { topicalPapersHref } from "@/lib/topical-papers";
import { boardCrumbs } from "@/lib/subject-page";
import {
  CalendarDays,
  ChevronRight,
  FileText,
  GraduationCap,
  Layers,
  ListTree,
  Package,
  ScrollText,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return BOARD_SLUGS.map((board) => ({ board }));
}

export async function generateMetadata({ params }: PageProps<"/boards/[board]/resources">): Promise<Metadata> {
  const { board } = await params;
  if (!isBoardSlug(board)) return NOT_FOUND_METADATA;
  return {
    title: `${getBoardBySlug(board).code} study library`,
    description: `Past papers, topical papers, syllabuses and timetables for ${getBoardTerms(board).displayName}.`,
  };
}

interface LibraryEntry {
  id: string;
  label: string;
  description: string;
  href: string;
  Icon: LucideIcon;
}

/**
 * Everything the board's study library holds, as one card per resource type. A type only shows
 * when at least one sample subject of the board has it.
 */
export default async function BoardResourcesPage({ params }: PageProps<"/boards/[board]/resources">) {
  const { board: boardParam } = await params;
  if (!isBoardSlug(boardParam)) notFound();
  const board = getBoardBySlug(boardParam);
  const terms = getBoardTerms(board.slug);
  const subjects = getQualifications(board.slug).flatMap((q) => getSubjects(board.slug, q.slug));
  const syllabusPlural = pluralTerm(terms.syllabusTerm);

  const entries: LibraryEntry[] = [
    subjects.some(hasPastPapers)
      ? {
          id: "past-papers",
          label: "Yearly past papers",
          description: "Question papers and mark schemes by year and series.",
          href: routes.boardPastPapers(board.slug),
          Icon: FileText,
        }
      : null,
    // Sold only as products (owner, 18 Dec 2026): the board's Topical Past Papers products.
    {
      id: "topical",
      label: "Topical Past Papers",
      description: "Past-paper questions grouped by topic, sold by subject.",
      href: topicalPapersHref(board.slug),
      Icon: ListTree,
    },
    subjects.some(hasSyllabusPage)
      ? {
          id: "syllabuses",
          label: syllabusPlural,
          description: `What each subject covers and how it is assessed.`,
          href: routes.boardSyllabuses(board.slug),
          Icon: ScrollText,
        }
      : null,
    // Owner brief, 17 Dec 2026: the learner Flashcards page on this board (sign-in first).
    boardHasFlashcards(board.slug)
      ? {
          id: "flashcards",
          label: "Flashcards",
          description: "Revise key concepts and test your knowledge, topic by topic.",
          href: routes.learnFlashcardDecks({ board: board.slug }),
          Icon: Layers,
        }
      : null,
    {
      id: "timetables",
      label: "Exam timetables",
      description: getTimetable(board.slug)
        ? "Exam days and sessions by qualification and subject."
        : "No sample timetable for this board yet.",
      href: routes.timetables(board.slug),
      Icon: CalendarDays,
    },
    productBoards().includes(board.slug)
      ? {
          id: "packs",
          label: "Products",
          description: "Predicted, solved, topical and practice products, and revision notes.",
          href: routes.products({ board: board.slug }),
          Icon: Package,
        }
      : null,
    courseBoards().includes(board.slug)
      ? {
          id: "courses",
          label: "Video courses",
          description: "Sample video courses for your subjects.",
          href: routes.courses({ board: board.slug }),
          Icon: GraduationCap,
        }
      : null,
  ].filter((entry): entry is LibraryEntry => entry !== null);

  return (
    <PageContainer>
      <PageIntro
        crumbs={boardCrumbs(board, [{ label: "Study library" }])}
        eyebrow={terms.displayName}
        title={`${board.code} study library`}
        description={`Everything for ${board.code} subjects in one place. Each resource is organised by ${terms.qualificationTerm.toLowerCase()} and subject.`}
      />

      <section className="pg__block" aria-labelledby="library-heading">
        <h2 id="library-heading" className="sr-only">
          Resources
        </h2>
        <ul className="cards cards--3">
          {entries.map(({ id, label, description, href, Icon }) => (
            <li key={id}>
              <Link href={href} className="card-link card-link--res">
                <span className="card-link__top">
                  <Icon className="card-link__ic" width={28} height={28} strokeWidth={1.7} aria-hidden="true" />
                  <ChevronRight className="card-link__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
                </span>
                <span className="card-link__txt">
                  <span className="card-link__title">{label}</span>
                  <span className="card-link__desc">{description}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <PrototypeNote>
        Prototype: the subjects and resources behind these links are sample data. Which resources PapaCambridge
        offers for {board.code}, and which are free, is not decided.
      </PrototypeNote>
    </PageContainer>
  );
}
