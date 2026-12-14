"use client";

import { useRecentQualification } from "@/context/board-provider";
import type { BoardSlug } from "@/data/boards";
import { OWNED_COURSES, OWNED_PRODUCTS } from "@/data/library-fixtures";
import { useOwnedIds } from "@/lib/account/owned-items";
import { routes } from "@/lib/routes";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

interface OwnedLink {
  readonly id: string;
  readonly title: string;
  readonly kind: string;
  readonly subjectKey: string;
  readonly href: string;
  readonly label: string;
}

/** Everything the account holds that opens a page today, from the same sample purchases as My Library. */
function ownedLinks(owned: readonly string[]): OwnedLink[] {
  const ids = new Set(owned);
  return [
    ...OWNED_PRODUCTS.filter((item) => item.status === "available" && item.open && ids.has(item.productSlug)).map((item) => ({
      id: item.id,
      title: item.title,
      kind: item.category,
      subjectKey: item.subjectKey,
      href: item.open!.href,
      label: item.open!.label,
    })),
    ...OWNED_COURSES.filter((item) => ids.has(item.courseSlug)).map((item) => ({
      id: item.id,
      title: item.title,
      kind: item.categoryLabel,
      subjectKey: item.subjectKey,
      href: routes.course(item.courseSlug),
      label: "Open course",
    })),
  ];
}

export interface OwnedStripProps {
  /** The header's board: nothing from another board is listed (owner brief, 14 Dec 2026). */
  readonly board: BoardSlug;
  /** Only this subject's purchases ("caie/igcse/mathematics-0580"). */
  readonly subjectKey?: string;
  /** Only products or only courses. */
  readonly only?: "products" | "courses";
}

/**
 * "Your purchases" at the top of the regular page they belong to (owner brief, 14 Dec 2026): the
 * same canonical page for every visitor, with what a signed-in student already owns listed first,
 * on the header's board, the level they last browsed first. Renders nothing for anyone without
 * purchases. Purchases come from the labelled sample fixtures (PC_FIXTURES=1 only, `useOwnedIds`).
 */
export function OwnedStrip({ board, subjectKey, only }: OwnedStripProps) {
  const owned = useOwnedIds();
  const level = useRecentQualification(board);
  const courseIds = new Set(OWNED_COURSES.map((item) => item.id));
  const links = ownedLinks(owned)
    .filter((link) => link.subjectKey.startsWith(`${board}/`))
    .filter((link) => !subjectKey || link.subjectKey === subjectKey)
    .filter((link) => !only || (only === "courses") === courseIds.has(link.id))
    .sort((a, b) => Number(b.subjectKey.startsWith(`${board}/${level}/`)) - Number(a.subjectKey.startsWith(`${board}/${level}/`)));
  if (!links.length) return null;
  return (
    <section className="owned" aria-labelledby="owned-heading">
      <div className="owned__head">
        <h2 id="owned-heading" className="owned__title">
          Your purchases
          <span className="tag tag--amber">Sample</span>
        </h2>
        <Link className="owned__all" href={routes.learnLibrary(only ?? "products")}>
          My Library
          <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
      <ul className="owned__list">
        {links.map((link) => (
          <li key={link.id} className="owned__item">
            <span className="owned__text">
              <span className="owned__name">{link.title}</span>
              <span className="owned__kind">
                {link.kind} · <span className="owned__own">Owned</span>
              </span>
            </span>
            <Link className="btn btn--sm btn--neutral" href={link.href}>
              {link.label}
              <span className="sr-only">: {link.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
