"use client";

import { getBoardBySlug, isBoardSlug } from "@/data/boards";
import { resolveSubject, subjectLabel } from "@/data/learner";
import type { LibraryCatalog } from "@/data/library-catalog";
import { ACCESS_FILTERS, activeFilterCount, WHEN_FILTERS, type LibraryEntry, type LibraryFilters } from "@/lib/library/model";
import { useRadioGroup } from "@papacambridge/ui";
import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { lazy, Suspense, useId, useRef, useState } from "react";

/*
 * The themed select (Base UI, about 11 KB gzip) is not part of the page's first scripts: it loads
 * when a list with filters is shown (Overview has none). Until it arrives, the same pill is drawn
 * with the same label and value, so nothing moves.
 */
const ThemedSelect = lazy(() => import("@/components/papers/filter-select").then((module) => ({ default: module.FilterSelect<string> })));

interface FacetSelectProps {
  readonly label: string;
  readonly allLabel: string;
  readonly value: string | undefined;
  readonly options: readonly { readonly value: string; readonly label: string }[];
  readonly onChange: (value: string | undefined) => void;
}

export function FacetSelect(props: FacetSelectProps) {
  const current = props.options.find((option) => option.value === props.value);
  return (
    <Suspense
      fallback={
        <span className="fsel" data-set={current ? "" : undefined} aria-hidden="true">
          <span className="fsel__k">{props.label}</span>
          <span className="fsel__v">{current?.label ?? props.allLabel}</span>
          <ChevronDown className="fsel__chev" width={16} height={16} strokeWidth={2} />
        </span>
      }
    >
      <ThemedSelect {...props} />
    </Suspense>
  );
}

export interface ChipOption {
  readonly value: string;
  readonly label: string;
  readonly count: number;
}

type SelectKey = "type" | "board" | "qual" | "subject" | "topic" | "access" | "when" | "status";

export interface Facet {
  readonly key: SelectKey;
  readonly label: string;
  readonly allLabel: string;
  readonly options: readonly { readonly value: string; readonly label: string }[];
}

const uniq = <T,>(values: readonly T[]) => [...new Set(values)];

/**
 * The selects a list offers, built from the entries it holds (so a choice never leads to an empty
 * list on its own) and narrowed by the choices above it: board → qualification → subject → topic.
 * A select with one option is left out unless it is set.
 */
export function facets(entries: readonly LibraryEntry[], filters: LibraryFilters, catalog: LibraryCatalog, keys: readonly SelectKey[]): Facet[] {
  const keyed = entries.filter((entry) => entry.subjectKey);
  const parts = (entry: LibraryEntry) => entry.subjectKey!.split("/");
  const inBoard = keyed.filter((entry) => !filters.board || parts(entry)[0] === filters.board);
  const inQual = inBoard.filter((entry) => !filters.qual || parts(entry)[1] === filters.qual);
  const boards = uniq(keyed.map((entry) => parts(entry)[0]!));
  const result: Facet[] = [];
  for (const key of keys) {
    let options: { value: string; label: string }[] = [];
    if (key === "board") {
      options = boards.map((board) => ({ value: board, label: isBoardSlug(board) ? getBoardBySlug(board).code : board }));
    } else if (key === "qual") {
      options = uniq(inBoard.map((entry) => `${parts(entry)[0]}/${parts(entry)[1]}`)).flatMap((pair) => {
        const subject = keyed.map((entry) => resolveSubject(entry.subjectKey!)).find((s) => s && `${s.board}/${s.qualification.slug}` === pair);
        if (!subject) return [];
        return [{ value: subject.qualification.slug, label: boards.length > 1 && !filters.board ? `${subject.boardCode} · ${subject.qualification.name}` : subject.qualification.name }];
      });
      options = options.filter((option, index) => options.findIndex((o) => o.value === option.value) === index);
    } else if (key === "subject") {
      options = uniq(inQual.map((entry) => entry.subjectKey!)).flatMap((subjectKey) => {
        const subject = resolveSubject(subjectKey);
        return subject ? [{ value: subjectKey, label: boards.length > 1 && !filters.board ? `${subjectLabel(subject.subject)} (${subject.boardCode})` : subjectLabel(subject.subject) }] : [];
      });
    } else if (key === "topic") {
      if (!filters.subject) continue;
      const topics = catalog.topics[filters.subject] ?? [];
      const present = new Set(entries.filter((entry) => entry.subjectKey === filters.subject && entry.topicId).map((entry) => entry.topicId));
      options = topics.filter((topic) => present.has(topic.id)).map((topic) => ({ value: topic.id, label: topic.name }));
    } else if (key === "access") {
      options = ACCESS_FILTERS.filter((filter) => entries.some(filter.test)).map(({ value, label }) => ({ value, label }));
    } else if (key === "when") {
      options = WHEN_FILTERS.map(({ value, label }) => ({ value, label }));
    } else if (key === "status") {
      options = [
        { value: "unfinished", label: "Not finished" },
        { value: "finished", label: "Finished" },
      ];
    }
    if (options.length > 1 || filters[key]) result.push({ key, ...FACET_LABELS[key], options });
  }
  return result;
}

const FACET_LABELS: Readonly<Record<SelectKey, { label: string; allLabel: string }>> = {
  type: { label: "Type", allLabel: "All" },
  board: { label: "Board", allLabel: "All" },
  qual: { label: "Qualification", allLabel: "All" },
  subject: { label: "Subject", allLabel: "All" },
  topic: { label: "Topic", allLabel: "All" },
  access: { label: "Access", allLabel: "Any" },
  when: { label: "Opened", allLabel: "Any time" },
  status: { label: "Status", allLabel: "Any" },
};

/** Choosing a board, qualification or subject clears the choices that depend on it. */
export function changeFilter(filters: LibraryFilters, key: keyof LibraryFilters, value: string): LibraryFilters {
  const next = { ...filters, [key]: value };
  if (key === "board") return { ...next, qual: "", subject: "", topic: "" };
  if (key === "qual") return { ...next, subject: "", topic: "" };
  if (key === "subject") return { ...next, topic: "" };
  return next;
}

function Chips({ label, options, value, onChange }: { label: string; options: readonly ChipOption[]; value: string; onChange: (value: string) => void }) {
  const values = options.map((option) => option.value);
  const radio = useRadioGroup({ values, value, onChange });
  return (
    <div className="mlib-chips" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button key={option.value || "all"} type="button" className="pill-link mlib-chip" {...radio(option.value)} onClick={() => onChange(option.value)}>
          {option.label}
          <span className="count">{option.count}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * A library list's tools: search, the frequently used choice as chips (type, or course status),
 * then board, qualification, subject, topic, access or time selects. On narrow screens the selects
 * sit behind a Filters button that shows how many are set. The result count is announced politely.
 */
export function FilterBar({
  searchLabel,
  filters,
  onChange,
  chips,
  facetList,
  resultText,
}: {
  searchLabel: string;
  filters: LibraryFilters;
  onChange: (next: LibraryFilters) => void;
  chips?: { readonly label: string; readonly key: "type" | "status"; readonly options: readonly ChipOption[] };
  facetList: readonly Facet[];
  resultText: string;
}) {
  const inputId = useId();
  const panelId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const set = activeFilterCount({ ...filters, ...(chips ? { [chips.key]: "" } : {}) });
  const any = Boolean(filters.q || activeFilterCount(filters));
  return (
    <div className="mlib-tools">
      <div className="mlib-tools__row">
        <form role="search" className="mlib-search" onSubmit={(event) => event.preventDefault()}>
          <label htmlFor={inputId} className="sr-only">
            {searchLabel}
          </label>
          <div className="field mlib-field">
            <Search width={18} height={18} strokeWidth={2} aria-hidden="true" />
            <input
              ref={inputRef}
              id={inputId}
              type="search"
              value={filters.q}
              placeholder="Title, subject, code or topic"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
              maxLength={80}
              onChange={(event) => onChange({ ...filters, q: event.target.value })}
            />
            {filters.q ? (
              <button
                type="button"
                className="gx__clear"
                aria-label="Clear search"
                onClick={() => {
                  onChange({ ...filters, q: "" });
                  inputRef.current?.focus();
                }}
              >
                <X width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </form>
        {facetList.length ? (
          <button type="button" className="btn btn--neutral btn--sm mlib-tools__toggle" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((value) => !value)}>
            <SlidersHorizontal width={16} height={16} strokeWidth={2} aria-hidden="true" />
            Filters{set ? <span className="count">{set}<span className="sr-only"> set</span></span> : null}
          </button>
        ) : null}
      </div>
      {chips && chips.options.length > 2 ? (
        <Chips label={chips.label} options={chips.options} value={filters[chips.key]} onChange={(value) => onChange({ ...filters, [chips.key]: value })} />
      ) : null}
      {facetList.length ? (
        <div className="mlib-tools__more" id={panelId} data-open={open}>
          <div className="mlib-tools__selects" role="group" aria-label="Filters">
            {facetList.map((facet) => (
              <FacetSelect
                key={facet.key}
                label={facet.label}
                allLabel={facet.allLabel}
                value={filters[facet.key] || undefined}
                options={facet.options}
                onChange={(value) => onChange(changeFilter(filters, facet.key, value ?? ""))}
              />
            ))}
          </div>
        </div>
      ) : null}
      <div className="mlib-tools__status">
        <p className="mlib-count" role="status">
          {resultText}
        </p>
        {any ? (
          <button type="button" className="mlib-clear" onClick={() => onChange({ ...filters, q: "", type: "", board: "", qual: "", subject: "", topic: "", access: "", when: "", status: "" })}>
            Clear filters
          </button>
        ) : null}
      </div>
    </div>
  );
}
