"use client";

import { EmptyNote, Section } from "@/components/learner/parts";
import { filterEntries, NO_FILTERS, TYPE_LABELS, type LibraryEntry, type LibraryType } from "@/lib/library/model";
import { routes } from "@/lib/routes";
import { removeSaved, restoreSaved, wishlistStore, type SavedItem } from "@/lib/wishlist";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { EntryRow } from "./entry-row";
import { facets, FilterBar, type ChipOption } from "./filters";
import { failureText, NoMatch, resultText, useShowMore } from "./list-parts";
import type { SectionProps } from "./my-library";
import { useUrlFilters } from "./use-filters";

const SAVED_ORDER: readonly LibraryType[] = ["product", "course", "note", "mcq", "topical", "flashcards"];

interface Removed {
  readonly item: SavedItem;
  readonly index: number;
}

/**
 * Saved: one list for everything saved anywhere on the site (packs, courses, notes, MCQs, topical
 * questions and flashcards), newest first, one entry per resource. It reads the saved list that
 * already exists (no second bookmarks store). Remove takes the item out at once with Undo; saved
 * MCQs and flashcards get a direct Practise link. Opening an item goes to its original page.
 */
export function SavedSection({ data, catalog, state, onRetry }: SectionProps) {
  const [filters, setFilters] = useUrlFilters();
  const [removed, setRemoved] = useState<Removed | null>(null);
  const [message, setMessage] = useState("");
  const undoRef = useRef<HTMLButtonElement>(null);
  const rowsRef = useRef<HTMLUListElement>(null);
  // After Undo, focus goes back to the restored item's Remove button (where the student was).
  const refocusRef = useRef<string | null>(null);
  const entries = data.saved.items;
  const shown = filterEntries(entries, filters, data.now);
  const { shown: limit, more } = useShowMore(shown.length);
  const present = SAVED_ORDER.filter((type) => entries.some((entry) => entry.type === type));
  const chips: ChipOption[] = [
    { value: "", label: "All", count: entries.length },
    ...present.map((type) => ({ value: type, label: TYPE_LABELS[type], count: entries.filter((entry) => entry.type === type).length })),
  ];
  const failed = data.saved.status === "error";

  useEffect(() => {
    if (removed) undoRef.current?.focus();
  }, [removed]);
  useEffect(() => {
    const id = refocusRef.current;
    if (!id) return;
    const row = [...(rowsRef.current?.querySelectorAll<HTMLElement>("[data-saved]") ?? [])].find((element) => element.dataset.saved === id);
    if (!row) return;
    refocusRef.current = null;
    row.querySelector<HTMLElement>(".mlib-row__remove")?.focus();
  }, [entries]);

  const remove = (entry: LibraryEntry) => {
    const items = wishlistStore.read();
    const index = items.findIndex((item) => item.id === entry.savedId);
    if (index < 0) return;
    removeSaved(items[index]!.id);
    setRemoved({ item: items[index]!, index });
    setMessage(`Removed “${entry.title}” from saved.`);
  };
  const undo = () => {
    if (!removed) return;
    refocusRef.current = removed.item.id;
    restoreSaved(removed.item, removed.index);
    setMessage(`“${removed.item.title}” is saved again.`);
    setRemoved(null);
  };

  return (
    <Section
      id="lib-saved"
      title="Saved"
      state={failed ? "error" : state}
      onRetry={failed ? () => data.retry("saved") : onRetry}
      errorText={failureText("Your saved items", failed)}
    >
      <div className="mlib-live" data-on={message ? "" : undefined}>
        <p role="status">{message}</p>
        {removed ? (
          <button ref={undoRef} type="button" className="btn btn--neutral btn--sm" onClick={undo}>
            Undo<span className="sr-only">: put back {removed.item.title}</span>
          </button>
        ) : null}
      </div>
      {!entries.length ? (
        <EmptyNote title="Nothing saved yet" action={<Link className="btn btn--neutral btn--sm" href={routes.learnSubjects()}>Go to my subjects</Link>}>
          Use Save on a study pack, course, revision note, multiple-choice question, topical question or flashcard and it appears here.
          Saved items stay in this browser tab only.
        </EmptyNote>
      ) : (
        <>
          <FilterBar
            searchLabel="Search what you saved"
            filters={filters}
            onChange={setFilters}
            chips={{ label: "Saved item type", key: "type", options: chips }}
            facetList={facets(entries, filters, catalog, ["board", "qual", "subject", "topic", "access"])}
            resultText={resultText(shown.length, entries.length, "saved item")}
          />
          {!shown.length ? (
            <NoMatch what="saved items" onClear={() => setFilters(NO_FILTERS)} />
          ) : (
            <ul ref={rowsRef} className="mlib-rows" aria-label="Saved items">
              {shown.slice(0, limit).map((entry) => (
                <EntryRow key={entry.key} entry={entry} catalog={catalog} now={data.now} showWhen="saved" onRemove={remove} />
              ))}
            </ul>
          )}
          {more}
          <p className="mlib-note">Saved items stay in this browser tab only, until accounts are connected.</p>
        </>
      )}
    </Section>
  );
}
