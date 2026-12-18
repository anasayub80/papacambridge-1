"use client";

import { useBoard, useBoardParam } from "@/context/board-provider";
import type { BoardSlug } from "@/data/boards";
import { freeFeatureHref, freeFeatures, type FreeFeatureId } from "@/data/free-features";
import { useHydrated } from "@/lib/tab-store";
import { ChevronRight, FileText, Layers, ListChecks, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

/** The study library's icons for the same resources (MCQ Practice: the plans page's MCQ Solver icon). */
const ICONS: Readonly<Record<FreeFeatureId, LucideIcon>> = { "past-papers": FileText, "mcq-solver": ListChecks, flashcards: Layers };

/**
 * The free features as the study library's resource cards (`card-link--res`), each opening its page on
 * the student's board. The board joins the links after hydration only, so the server's HTML and the
 * first render agree; a `?board=` in the address (the header's link carries it) becomes the chosen board.
 */
export function FreeFeatureCards() {
  return (
    <Suspense fallback={<Cards board={null} />}>
      <BoardCards />
    </Suspense>
  );
}

function BoardCards() {
  const params = useSearchParams();
  useBoardParam(params.get("board"));
  const hydrated = useHydrated();
  const { selectedBoard, boardKnown } = useBoard();
  return <Cards board={hydrated && boardKnown ? (selectedBoard?.slug ?? null) : null} />;
}

function Cards({ board }: { board: BoardSlug | null }) {
  return (
    <ul className="cards cards--3">
      {freeFeatures().map(({ id, title, description, signIn }) => {
        const Icon = ICONS[id];
        return (
          <li key={id}>
            <Link href={freeFeatureHref(id, board)} className="card-link card-link--res" data-feature={id}>
              <span className="card-link__top">
                <Icon className="card-link__ic" width={28} height={28} strokeWidth={1.7} aria-hidden="true" />
                <ChevronRight className="card-link__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="card-link__txt">
                <span className="card-link__title">{title}</span>
                <span className="card-link__desc">{description}</span>
                {signIn ? <span className="card-link__desc">Sign in to open.</span> : null}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
