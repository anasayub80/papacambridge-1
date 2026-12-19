"use client";

import { useBoard, useBoardParam } from "@/context/board-provider";
import type { BoardSlug } from "@/data/boards";
import { featureToolHref, plansHref, type FeatureId } from "@/data/features/registry";
import { useHydrated } from "@/lib/tab-store";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

/*
 * Board-aware links on a feature page (brief, Phase 6: "Preserve the selected exam board"). The page
 * is the same static HTML for everyone; the student's board joins these links after hydration, so the
 * server's HTML and the first render agree (as on the Free Features page). `FeatureBoardParam` makes a
 * `?board=` in the address the chosen board, once per page.
 */

/** The chosen board, once known in the browser; null on the server and during hydration. */
function useKnownBoard(): BoardSlug | null {
  const hydrated = useHydrated();
  const { selectedBoard, boardKnown } = useBoard();
  return hydrated && boardKnown ? (selectedBoard?.slug ?? null) : null;
}

/** Adopts `?board=` from the address (render inside a Suspense boundary: it reads the search params). */
export function FeatureBoardParam() {
  const params = useSearchParams();
  useBoardParam(params.get("board"));
  return null;
}

export type BoardTarget = { readonly kind: "tool"; readonly id: FeatureId } | { readonly kind: "plans" };

/** A link whose address follows the chosen board: a feature's tool, or the Student Plans' cards. */
export function BoardLink({ to, className, children }: { to: BoardTarget; className?: string; children: ReactNode }) {
  const board = useKnownBoard();
  const href = to.kind === "plans" ? plansHref(board) : featureToolHref(to.id, board);
  if (!href) return null;
  return (
    <Link className={className} href={href}>
      {children}
    </Link>
  );
}
