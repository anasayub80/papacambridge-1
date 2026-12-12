"use client";

import { STUDENT_PLAN, STUDENT_PLANS, planHref } from "@/data/pricing";
import { PageHead, SampleFootnote, useSectionState } from "@/components/learner/parts";
import { useLearner } from "@/components/learner/learner-context";
import type { LibraryCatalog } from "@/data/library-catalog";
import { LEGACY_HASHES, LIBRARY_SECTIONS, readSection, SECTION_LABELS, type LibrarySection } from "@/lib/library/model";
import { routes } from "@/lib/routes";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { CoursesSection } from "./courses-section";
import { HistorySection } from "./history-section";
import { OverviewSection } from "./overview-section";
import { ProductsSection } from "./products-section";
import { SavedSection } from "./saved-section";
import { useLibrary, type LibraryData } from "./use-library";

export interface SectionProps {
  readonly data: LibraryData;
  readonly catalog: LibraryCatalog;
  /** The reviewer's simulated loading or failure for this page ("ready" otherwise). */
  readonly state: "ready" | "loading" | "error";
  readonly onRetry: () => void;
}

function counts(data: LibraryData): Readonly<Record<LibrarySection, number | null>> {
  return {
    overview: null,
    products: data.products.status === "ready" ? data.products.items.length : null,
    courses: data.courses.status === "ready" ? data.courses.items.length : null,
    saved: data.saved.status === "ready" ? data.saved.items.length : null,
    history: data.history.status === "ready" ? data.history.items.length : null,
  };
}

/**
 * My Library (Phase 1B.5): sample purchases, owned courses, everything saved and study history, in
 * five sections held in the address bar (`?section=saved`), so refresh, Back and shared links land
 * in the same place. Links from earlier phases (`#products`, `#recent`…) still arrive. The page reads
 * what this tab already stores; opening anything from here changes no progress.
 */
export function MyLibrary({ catalog }: { catalog: LibraryCatalog }) {
  const params = useSearchParams();
  const router = useRouter();
  const section = readSection(params);
  const { sections, accessState } = useLearner();
  const [state, onRetry] = useSectionState(sections);
  const data = useLibrary(catalog, routes.learnLibrary(section));

  // `/learn/library#recent` (Home and other pages before 1B.5) → `?section=history`.
  useEffect(() => {
    const target = LEGACY_HASHES[window.location.hash.slice(1)];
    if (target && !params.get("section")) router.replace(routes.learnLibrary(target), { scroll: false });
  }, [params, router]);

  const count = counts(data);
  const bought = data.products.items.length + data.courses.items.length;
  const props: SectionProps = { data, catalog, state, onRetry };

  return (
    <div className="lpage mlib">
      <PageHead title="My Library" lede="What you've bought, saved and studied, in one place." />
      <nav className="mlib-nav" aria-label="Library sections">
        <ul>
          {LIBRARY_SECTIONS.map((id) => (
            <li key={id}>
              <Link className="pill-link" href={routes.learnLibrary(id)} aria-current={id === section ? "page" : undefined} scroll={false}>
                {SECTION_LABELS[id]}
                {count[id] !== null ? <span className="count">{count[id]}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {!data.storageOk ? (
        <p className="mlib-alert" role="note">
          This browser is blocking site storage, so saves and progress last only while this page is open.
        </p>
      ) : null}
      {accessState === "expired" && bought ? (
        <p className="mlib-alert">
          Your sample {STUDENT_PLAN} has ended, and everything you bought separately is still here under its own terms.{" "}
          <Link href={planHref()}>See {STUDENT_PLANS}</Link>
        </p>
      ) : null}
      <div className="mlib-body" key={section}>
        {section === "overview" ? (
          <OverviewSection {...props} />
        ) : section === "products" ? (
          <ProductsSection {...props} />
        ) : section === "courses" ? (
          <CoursesSection {...props} />
        ) : section === "saved" ? (
          <SavedSection {...props} />
        ) : (
          <HistorySection {...props} />
        )}
      </div>
      <SampleFootnote />
    </div>
  );
}
