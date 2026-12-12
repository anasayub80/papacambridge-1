"use client";

import { STUDENT_PLAN } from "@/data/pricing";
import { EmptyNote, Section } from "@/components/learner/parts";
import { useLearner } from "@/components/learner/learner-context";
import { filterEntries, NO_FILTERS, type LibraryEntry } from "@/lib/library/model";
import type { ProductView } from "@/lib/library/sources";
import { routes } from "@/lib/routes";
import Link from "next/link";
import { useId, useMemo } from "react";
import { ProductCard } from "./cards";
import { facets, FilterBar, type Facet } from "./filters";
import { contextGroups, failureText, NoMatch, resultText } from "./list-parts";
import type { SectionProps } from "./my-library";
import { useUrlFilters } from "./use-filters";

const typeOf = (view: ProductView) => view.product.type ?? "other";

/**
 * My products: the sample purchases (study packs), the student's board and qualification first.
 * Each card says what was bought (papers, session), how it's held (sample terms) and how it opens
 * today. Download appears only where the sample's rights allow it, and it is switched off: nothing
 * is delivered in the prototype.
 */
export function ProductsSection({ data, catalog, state, onRetry }: SectionProps) {
  const { profile } = useLearner();
  const [filters, setFilters] = useUrlFilters();
  const noteId = useId();
  const views = data.products.items;
  const byKey = useMemo(() => new Map(views.map((view) => [view.entry.key, view])), [views]);
  const entries = useMemo(() => views.map((view) => view.entry), [views]);
  const typeFor = (entry: LibraryEntry) => typeOf(byKey.get(entry.key)!);
  const shown = filterEntries(entries, filters, data.now, { typeOf: typeFor }).map((entry) => byKey.get(entry.key)!);
  // Pack type as a select: a student owns a few packs of many types, so chips would be one each.
  const types = [...new Map(views.map((view) => [typeOf(view), view.product.category])).entries()];
  const typeFacet: Facet = { key: "type", label: "Pack type", allLabel: "All", options: types.map(([value, label]) => ({ value, label })) };
  const groups = contextGroups(shown, (view) => view.entry.subjectKey, profile?.board ?? null, profile?.qualification ?? null);
  const anyDownload = shown.some((view) => view.product.download && view.entry.access.status === "open");
  const failed = data.products.status === "error";

  return (
    <Section
      id="lib-products"
      title="My products"
      sample={views.length > 0}
      state={failed ? "error" : state}
      onRetry={failed ? () => data.retry("products") : onRetry}
      errorText={failureText("Your study packs", failed)}
      rows={4}
    >
      {!views.length ? (
        <EmptyNote title="No study packs yet" action={<Link className="btn btn--neutral btn--sm" href={routes.products()}>Browse study packs</Link>}>
          Packs you buy appear here, with how to open them. They stay when a {STUDENT_PLAN} ends.
        </EmptyNote>
      ) : (
        <>
          <FilterBar
            searchLabel="Search your study packs"
            filters={filters}
            onChange={setFilters}
            facetList={[...(types.length > 1 || filters.type ? [typeFacet] : []), ...facets(entries, filters, catalog, ["board", "qual", "subject", "access"])]}
            resultText={resultText(shown.length, views.length, "study pack")}
          />
          {!shown.length ? (
            <NoMatch what="study packs" onClear={() => setFilters(NO_FILTERS)} />
          ) : (
            groups.map((group) => (
              <div key={group.id} className="mlib-group">
                {group.label ? <h3 className="mlib-group__title">{group.label}</h3> : null}
                <ul className="mlib-grid mlib-grid--packs" aria-label={group.label ?? "Study packs"}>
                  {group.items.map((view) => (
                    <ProductCard key={view.product.id} view={view} downloadNoteId={noteId} />
                  ))}
                </ul>
              </div>
            ))
          )}
          <p className="mlib-note" id={noteId} hidden={!anyDownload}>
            Downloads aren&rsquo;t connected in this prototype. Where a sample pack&rsquo;s terms allow them, the Download button is shown switched off.
          </p>
          <p className="mlib-note">
            Purchases here are samples: real formats, delivery and access lengths aren&rsquo;t decided, and so is whether a {STUDENT_PLAN} includes any study pack.
          </p>
        </>
      )}
    </Section>
  );
}
