"use client";

import { ProductCard } from "@/components/my-library/cards";
import { ownedProducts, type ProductView } from "@/lib/library/sources";
import { routes } from "@/lib/routes";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useLearner } from "./learner-context";
import { Section, useSectionState } from "./parts";

/** What Home needs from the catalogs, built on the server (`app/learn/(shell)/page.tsx`). */
export interface HomeLibrary {
  /** Slugs of the sample products still on sale (a withdrawn one says so in My Library). */
  readonly products: readonly string[];
}

/** Product cards Home shows; My Library has the rest. */
const CARDS = 4;

/**
 * "My products" on Home (learner Home redesign, 14 Dec 2026): the purchases that open today on the
 * header's board, the student's own level first, drawn with My Library's own card (`ProductCard`,
 * compact). Ended and withdrawn purchases stay in My Library. Nothing renders without any: only the
 * sample student holds purchases (PC_FIXTURES), and they are labelled samples.
 */
export function HomeProducts({ library }: { library: HomeLibrary }) {
  const { activity, profile, sections } = useLearner();
  const [state, retry] = useSectionState(sections);
  // A source that throws (corrupt fixtures) shows this section's error; Try again builds it again.
  const [attempt, setAttempt] = useState(0);
  const board = profile?.board ?? null;
  const level = profile?.qualification ?? null;
  const views = useMemo<ProductView[] | null>(() => {
    void attempt;
    try {
      return ownedProducts({ sample: activity === "sample", catalog: library });
    } catch {
      return null;
    }
  }, [activity, library, attempt]);
  const open = (views ?? [])
    .filter((view) => view.entry.access.status === "open" && board !== null && view.product.subjectKey.startsWith(`${board}/`))
    .sort((a, b) => Number(b.product.subjectKey.startsWith(`${board}/${level}/`)) - Number(a.product.subjectKey.startsWith(`${board}/${level}/`)));
  if (views && !open.length) return null;
  const all = views?.length ?? 0;
  return (
    <Section
      id="home-products"
      title="My products"
      sample
      state={views === null ? "error" : state}
      onRetry={views === null ? () => setAttempt((n) => n + 1) : retry}
      rows={2}
      errorText={
        <>
          <b>Your products didn&rsquo;t load.</b> The rest of Home still works, and My Library lists them too.
        </>
      }
      action={
        <Link className="lsec__link" href={routes.learnLibrary("products")}>
          {all > 1 ? `All ${all} in My Library` : "My Library"}
        </Link>
      }
    >
      <ul className="mlib-grid lhome-packs" aria-label="Products you can open">
        {open.slice(0, CARDS).map((view) => (
          <ProductCard key={view.product.id} view={view} compact />
        ))}
      </ul>
    </Section>
  );
}
