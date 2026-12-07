"use client";

import { ROW_ITEM, ROW_LIST } from "@/components/discovery/rows";
import { useBoard } from "@/context/board-provider";
import { getBoardBySlug, isBoardSlug } from "@/data/boards";
import type { SearchableItem } from "@/data/synthetic-catalog";
import { SHOW_PROTOTYPE_QA_CONTROLS } from "@/lib/prototype-qa";
import { routes } from "@/lib/routes";
import { replaceSearchParams } from "@/lib/url-state";
import {
  Badge,
  EmptyState,
  ErrorState,
  Skeleton,
  buttonClasses,
  cn,
  useRadioGroup,
} from "@papacambridge/ui";
import { ArrowRight, Search, X } from "lucide-react";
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
    <li className={ROW_ITEM}>
      <Link
        href={item.href}
        onClick={onOpen}
        className="group -mx-2 flex items-start gap-3 rounded-[var(--radius-sm)] px-2 py-3.5 transition-colors duration-[var(--motion-fast)] hover:bg-hover"
      >
        <span className="mt-0.5">
          <KindIcon kind={item.kind} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[15px] font-semibold leading-snug text-text">{item.title}</span>
            {item.syllabusCode && item.kind !== "paper" ? (
              <span className="pc-tabular rounded-[4px] border border-border bg-raised px-1.5 py-0.5 text-[12px] font-medium text-text-secondary">
                {item.syllabusCode}
              </span>
            ) : null}
          </span>
          <span className="mt-0.5 block text-[13px] text-muted">{item.subtitle}</span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <Badge tone="neutral">{item.boardCode}</Badge>
          <ArrowRight
            className="h-4 w-4 text-muted transition-[color,transform] duration-[var(--motion-fast)] group-hover:translate-x-0.5 group-hover:text-accent-text"
            strokeWidth={1.8}
            aria-hidden="true"
          />
        </span>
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
      <form role="search" onSubmit={(event) => event.preventDefault()} className="max-w-[640px]">
        <label htmlFor={inputId} className="mb-1.5 block text-[13px] font-medium text-text-secondary">
          Search boards, subjects, codes, papers and courses
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted"
            strokeWidth={1.8}
            aria-hidden="true"
          />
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
            className="h-12 w-full rounded-[var(--radius-md)] border border-border bg-surface pl-11 pr-12 text-[16px] text-text placeholder:text-muted transition-colors duration-[var(--motion-fast)] hover:border-border-strong focus-visible:border-border-strong [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                updateQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[var(--radius-sm)] text-muted hover:bg-hover hover:text-text cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </form>

      <div className="mt-4 flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div role="radiogroup" aria-label="Result type" className="flex flex-wrap gap-1.5">
          {FILTER_KINDS.map((item) => {
            const selected = kind === item.id;
            const count = hasQuery ? countFor(item.id) : null;
            return (
              <button
                key={item.id}
                type="button"
                {...kindRadioProps(item.id)}
                onClick={() => updateKind(item.id)}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-pill)] border px-3 text-[13px] font-medium cursor-pointer",
                  "transition-[background-color,border-color,color] duration-[var(--motion-fast)] ease-[var(--ease)]",
                  selected
                    ? "border-accent bg-accent-soft text-accent-soft-ink shadow-[inset_0_0_0_1px_var(--accent)]"
                    : "border-border bg-surface text-text-secondary hover:border-border-strong hover:bg-hover hover:text-text",
                )}
              >
                <span>{item.label}</span>
                {count !== null ? (
                  <span className={cn("pc-tabular text-[12px]", selected ? "opacity-80" : "text-muted")}>
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        <label className="inline-flex min-h-9 items-center gap-2 text-[13px] text-text-secondary cursor-pointer select-none">
          <input
            type="checkbox"
            checked={boardOnly}
            onChange={(event) => updateBoardOnly(event.target.checked)}
            className="h-4 w-4 accent-[var(--accent)]"
          />
          <span>Only {filterBoardCode}</span>
        </label>
      </div>

      <p aria-live="polite" className="pc-tabular mt-3 min-h-5 text-[13px] text-muted">
        {status}
      </p>

      <div className="mt-1">
        {previewState === "loading" ? (
          <div role="status" aria-label="Searching">
            <ul className={ROW_LIST}>
              {[0, 1, 2, 3, 4].map((index) => (
                <li key={index} className={cn(ROW_ITEM, "flex items-center gap-3 py-4")}>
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
          <div className="py-6">
            <p className="text-[15px] text-text-secondary">
              Search by subject name, syllabus or specification code, paper identifier or course.
            </p>
            <p className="mt-5 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">
              Try an example
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {QUICK_EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => updateQuery(example)}
                  className="pc-tabular inline-flex h-9 items-center rounded-[var(--radius-sm)] border border-border bg-surface px-3 text-[13px] font-medium text-text-secondary hover:border-border-strong hover:bg-hover hover:text-text cursor-pointer transition-colors"
                >
                  {example}
                </button>
              ))}
            </div>
            <Link
              href={routes.boards()}
              className="mt-6 inline-flex min-h-10 items-center gap-1.5 text-[14px] font-semibold text-accent-text underline-offset-4 hover:underline"
            >
              <span>Or browse by exam board</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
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
              <div className="flex flex-wrap justify-center gap-2">
                {filtersActive ? (
                  <button
                    type="button"
                    onClick={() => {
                      updateKind("all");
                      updateBoardOnly(false);
                    }}
                    className={buttonClasses({ variant: "outline", size: "sm" })}
                  >
                    Clear filters
                  </button>
                ) : null}
                <Link href={routes.boards()} className={buttonClasses({ variant: "ghost", size: "sm" })}>
                  Browse exam boards
                </Link>
              </div>
            }
          />
        ) : (
          <ul aria-label="Results">
            {shown.map((item) => (
              <ResultRow key={item.id} item={item} onOpen={() => setBoardSlug(item.boardSlug)} />
            ))}
          </ul>
        )}
      </div>

      {SHOW_PROTOTYPE_QA_CONTROLS ? (
        <p className="mt-4 flex flex-wrap items-center gap-2 text-[12px] text-muted">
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
