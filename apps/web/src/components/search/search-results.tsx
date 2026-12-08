"use client";

import { useBoard } from "@/context/board-provider";
import { getBoardBySlug, isBoardSlug } from "@/data/boards";
import type { SearchableItem } from "@/data/synthetic-catalog";
import { SHOW_PROTOTYPE_QA_CONTROLS } from "@/lib/prototype-qa";
import { routes } from "@/lib/routes";
import { replaceSearchParams } from "@/lib/url-state";
import { EmptyState, ErrorState, Skeleton, useRadioGroup } from "@papacambridge/ui";
import { ArrowRight, ChevronRight, Search, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useId, useMemo, useRef, useState } from "react";
import { runSyntheticSearch } from "./search-engine";
import {
  FILTER_KINDS,
  FILTER_KIND_IDS,
  KindIcon,
  QUICK_EXAMPLES,
  isSearchFilterKind,
  type SearchFilterKind,
} from "./search-shared";

const RESULT_LIMIT = 40;

function ResultRow({ item, onOpen }: { item: SearchableItem; onOpen: () => void }) {
  return (
    <li>
      <Link href={item.href} onClick={onOpen} className="row-link">
        <KindIcon kind={item.kind} />
        <span className="row-link__txt">
          <span className="row-link__title">
            <span>{item.title}</span>
            {item.syllabusCode && item.kind !== "paper" ? (
              <span className="tag pc-tabular">{item.syllabusCode}</span>
            ) : null}
          </span>
          <span className="row-link__sub">{item.subtitle}</span>
        </span>
        <span className="row-link__board">{item.boardCode}</span>
        <ChevronRight className="runs__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
      </Link>
    </li>
  );
}

/**
 * The full results page behind the search dialog's "See all results". State lives in the URL
 * (q, type, board), read once on mount so refresh, back and shared links return the same list.
 */
export function SearchResults() {
  const params = useSearchParams();
  const { boardSlug: activeBoard, setBoardSlug } = useBoard();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState(() => params.get("q") ?? "");
  const [kind, setKind] = useState<SearchFilterKind>(() => {
    const type = params.get("type");
    return isSearchFilterKind(type) ? type : "all";
  });
  const [boardOnly, setBoardOnly] = useState(() => isBoardSlug(params.get("board")));
  const [scopeBoard] = useState(() => {
    const board = params.get("board");
    return isBoardSlug(board) ? board : null;
  });
  const [previewState, setPreviewState] = useState<"ready" | "loading" | "error">("ready");

  // A board in the URL (from a board page) wins; otherwise the remembered board.
  const filterBoard = scopeBoard ?? activeBoard;
  const filterBoardCode = getBoardBySlug(filterBoard).code;

  const allResults = useMemo(
    () =>
      runSyntheticSearch({
        query,
        activeBoard: filterBoard,
        filterBoardOnly: boardOnly,
        kind: "all",
        limit: 500,
      }),
    [query, filterBoard, boardOnly],
  );
  const results = useMemo(
    () => (kind === "all" ? allResults : allResults.filter((item) => item.kind === kind)),
    [allResults, kind],
  );
  const shown = results.slice(0, RESULT_LIMIT);
  const countFor = (id: SearchFilterKind) =>
    id === "all" ? allResults.length : allResults.filter((item) => item.kind === id).length;

  const updateQuery = (next: string) => {
    setQuery(next);
    replaceSearchParams({ q: next.trim() || null });
  };
  const updateKind = (next: SearchFilterKind) => {
    setKind(next);
    replaceSearchParams({ type: next === "all" ? null : next }, 0);
  };
  const updateBoardOnly = (next: boolean) => {
    setBoardOnly(next);
    replaceSearchParams({ board: next ? filterBoard : null }, 0);
  };
  const kindRadioProps = useRadioGroup({ values: FILTER_KIND_IDS, value: kind, onChange: updateKind });

  const hasQuery = query.trim().length > 0;
  const filtersActive = kind !== "all" || boardOnly;

  let status = "";
  if (previewState === "ready" && hasQuery) {
    status =
      results.length > RESULT_LIMIT
        ? `Showing the ${RESULT_LIMIT} best of ${results.length} results`
        : `${results.length} ${results.length === 1 ? "result" : "results"}`;
  }

  return (
    <section aria-label="Search results">
      <form role="search" onSubmit={(event) => event.preventDefault()} className="pg__search-form srch__form">
        <label htmlFor={inputId} className="pg__label">
          Search boards, subjects, codes, papers and courses
        </label>
        <div className="field">
          <Search width={20} height={20} strokeWidth={2} aria-hidden="true" />
          <input
            ref={inputRef}
            id={inputId}
            type="search"
            value={query}
            onChange={(event) => updateQuery(event.target.value)}
            placeholder="e.g. 0610, Edexcel 4BI1, 0580/42/M/J/26"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          {query ? (
            <button
              type="button"
              className="gx__clear"
              onClick={() => {
                updateQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
            >
              <X width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </form>

      <div className="srch__filters">
        <div role="radiogroup" aria-label="Result type" className="srch__kinds">
          {FILTER_KINDS.map((item) => {
            const count = hasQuery ? countFor(item.id) : null;
            return (
              <button
                key={item.id}
                type="button"
                {...kindRadioProps(item.id)}
                onClick={() => updateKind(item.id)}
                className="pill-link"
              >
                <span>{item.label}</span>
                {count !== null ? <span className="count">{count}</span> : null}
              </button>
            );
          })}
        </div>
        <label className="check">
          <input type="checkbox" checked={boardOnly} onChange={(event) => updateBoardOnly(event.target.checked)} />
          <span>Only {filterBoardCode}</span>
        </label>
      </div>

      <p aria-live="polite" className="srch__status pc-tabular">
        {status}
      </p>

      <div>
        {previewState === "loading" ? (
          <div role="status" aria-label="Searching">
            <ul className="rows">
              {[0, 1, 2, 3, 4].map((index) => (
                <li key={index} className="row-link">
                  <Skeleton className="h-5 w-5 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                  <Skeleton className="h-5 w-14 rounded-full" />
                </li>
              ))}
            </ul>
          </div>
        ) : previewState === "error" ? (
          <ErrorState
            title="Search isn't available right now"
            description="Check your connection and try again. Your search and filters are kept."
            onRetry={() => setPreviewState("ready")}
          />
        ) : !hasQuery ? (
          <div className="srch__empty">
            <p className="pg-sub">
              Search by subject name, syllabus or specification code, paper identifier or course.
            </p>
            <p className="eyebrow srch__try">Try an example</p>
            <div className="srch__examples">
              {QUICK_EXAMPLES.map((example) => (
                <button key={example} type="button" onClick={() => updateQuery(example)} className="pill-link pc-tabular">
                  {example}
                </button>
              ))}
            </div>
            <Link href={routes.boards()} className="link-arrow srch__browse">
              <span>Or browse by exam board</span>
              <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        ) : shown.length === 0 ? (
          <EmptyState
            title={`No results for “${query.trim()}”`}
            description={
              filtersActive
                ? "Try all result types and every board, or check the code or spelling."
                : "Check the code or spelling, or browse subjects by exam board."
            }
            action={
              <>
                {filtersActive ? (
                  <button
                    type="button"
                    onClick={() => {
                      updateKind("all");
                      updateBoardOnly(false);
                    }}
                    className="btn btn--outline btn--sm"
                  >
                    Clear filters
                  </button>
                ) : null}
                <Link href={routes.boards()} className="btn btn--neutral btn--sm">
                  Browse exam boards
                </Link>
              </>
            }
          />
        ) : (
          <ul aria-label="Results" className="rows">
            {shown.map((item) => (
              <ResultRow key={item.id} item={item} onOpen={() => setBoardSlug(item.boardSlug)} />
            ))}
          </ul>
        )}
      </div>

      {SHOW_PROTOTYPE_QA_CONTROLS ? (
        <p className="dir__qa">
          <span>Preview states:</span>
          <button
            type="button"
            onClick={() => {
              setPreviewState("loading");
              window.setTimeout(() => setPreviewState("ready"), 900);
            }}
            className="underline underline-offset-2 hover:text-text cursor-pointer"
          >
            Loading
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => setPreviewState((s) => (s === "error" ? "ready" : "error"))}
            className="underline underline-offset-2 hover:text-text cursor-pointer"
          >
            {previewState === "error" ? "Restore" : "Error"}
          </button>
        </p>
      ) : null}
    </section>
  );
}
