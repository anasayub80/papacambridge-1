"use client";

import { BoardPrompt } from "@/components/board/board-prompt";
import { useBoard } from "@/context/board-provider";
import type { BoardSlug, ExamBoardCandidate } from "@/data/boards";
import type { SearchableItem } from "@/data/synthetic-catalog";
import { routes } from "@/lib/routes";
import { EmptyState, ErrorState, ModalDialog, Skeleton, useRadioGroup } from "@papacambridge/ui";
import { ArrowRight, Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { runSyntheticSearch } from "./search-engine";
import {
  FILTER_KINDS,
  FILTER_KIND_IDS,
  KindIcon,
  searchExamples,
  type SearchFilterKind,
} from "./search-shared";

export interface GlobalSearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialQuery?: string;
}

/** No board chosen yet: search covers one board, so the dialog asks for it first. */
function SearchBoardPrompt({ onClose }: { onClose: () => void }) {
  return (
    <>
      <div className="gs__head">
        <Search width={20} height={20} strokeWidth={2} aria-hidden="true" />
        <span className="gs__input gs__input--off">Search</span>
        <button type="button" onClick={onClose} aria-label="Close search" className="icon-btn">
          <X width={20} height={20} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
      <div className="gs__prompt">
        <BoardPrompt title="Choose your exam board to search" lede="Search covers one exam board at a time." as="h2" />
      </div>
    </>
  );
}

function GlobalSearchContent({
  initialQuery,
  onClose,
}: {
  initialQuery: string;
  onClose: () => void;
}) {
  const { selectedBoard, boardKnown } = useBoard();
  if (!selectedBoard) return boardKnown ? <SearchBoardPrompt onClose={onClose} /> : null;
  return <BoardSearch key={selectedBoard.slug} board={selectedBoard} initialQuery={initialQuery} onClose={onClose} />;
}

function BoardSearch({
  board,
  initialQuery,
  onClose,
}: {
  board: ExamBoardCandidate;
  initialQuery: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const boardSlug: BoardSlug = board.slug;

  const [query, setQuery] = useState(initialQuery);
  const [kind, setKind] = useState<SearchFilterKind>("all");
  const [activeIndex, setActiveIndex] = useState(0);
  const [simulatedState, setSimulatedState] = useState<"ready" | "loading" | "error">("ready");
  const inputRef = useRef<HTMLInputElement>(null);

  const selectKind = (next: SearchFilterKind) => {
    setKind(next);
    setActiveIndex(0);
  };
  const kindRadioProps = useRadioGroup({ values: FILTER_KIND_IDS, value: kind, onChange: selectKind });

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const results = useMemo(
    () =>
      runSyntheticSearch({
        query,
        board: boardSlug,
        kind,
        limit: 12,
      }),
    [query, boardSlug, kind],
  );

  const clampedIndex = results.length === 0 ? -1 : Math.min(activeIndex, results.length - 1);

  const handleSelectItem = useCallback(
    (item: SearchableItem) => {
      onClose();
      router.push(item.href);
    },
    [onClose, router],
  );

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (simulatedState !== "ready" || results.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (event.key === "Enter" && clampedIndex >= 0) {
      event.preventDefault();
      const target = results[clampedIndex];
      if (target) handleSelectItem(target);
    }
  };

  const triggerLoadingPreview = () => {
    setSimulatedState("loading");
    window.setTimeout(() => setSimulatedState("ready"), 650);
  };

  return (
    <>
      {/* Search Input Row */}
      <div className="gs__head">
        <Search width={20} height={20} strokeWidth={2} aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={true}
          aria-controls="pc-global-search-results"
          aria-activedescendant={
            clampedIndex >= 0 && results[clampedIndex]
              ? `search-opt-${results[clampedIndex].id}`
              : undefined
          }
          aria-label={`Search ${board.code} subjects, syllabus codes, paper IDs, resources and courses`}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
            if (simulatedState === "error") setSimulatedState("ready");
          }}
          onKeyDown={handleKeyDown}
          placeholder={`Search ${board.code}: subject, syllabus code, paper ID or course…`}
          className="gs__input"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setActiveIndex(0);
              inputRef.current?.focus();
            }}
            aria-label="Clear search query"
            className="gs__clear"
          >
            <X width={14} height={14} strokeWidth={2.2} aria-hidden="true" />
            <span>Clear</span>
          </button>
        ) : null}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close search"
          className="icon-btn"
        >
          <X width={20} height={20} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>

      {/* Filter Bar */}
      <div className="gs__filters">
        <div className="gs__kinds" role="radiogroup" aria-label="Filter search category">
          {FILTER_KINDS.map((item) => (
            <button
              key={item.id}
              type="button"
              {...kindRadioProps(item.id)}
              onClick={() => selectKind(item.id)}
              className="pill-link pill-link--sm"
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Search covers the chosen board only; the header's board button changes it. */}
        <span className="gs__scope">
          Searching <b>{board.code}</b>
        </span>
      </div>

      {/* Quick Example Queries when empty */}
      {!query && simulatedState === "ready" ? (
        <div className="gs__examples">
          <p className="eyebrow">Try an example</p>
          <div>
            {searchExamples(board).map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => {
                  setQuery(example);
                  setActiveIndex(0);
                  inputRef.current?.focus();
                }}
                className="pill-link pill-link--sm pc-tabular"
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Results Body */}
      <div
        id="pc-global-search-results"
        role="listbox"
        aria-label="Search results"
        className="gs__results"
      >
        {simulatedState === "loading" ? (
          <div className="space-y-3 p-3" role="status" aria-live="polite" aria-label="Searching fixtures">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="flex items-center gap-3">
                <Skeleton className="h-5 w-5 shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
                <Skeleton className="h-5 w-14 rounded-full" />
              </div>
            ))}
          </div>
        ) : simulatedState === "error" ? (
          <ErrorState
            title="Search preview unavailable"
            description="Simulated offline or search timeout state. Retry to restore local synthetic fixtures without losing your query."
            onRetry={() => setSimulatedState("ready")}
          />
        ) : results.length === 0 ? (
          <EmptyState
            title={`No ${board.code} matches for "${query}"`}
            description={`Search covers ${board.code} only. Try one of its syllabus codes, such as ${board.sampleCodes[0] ?? "a code"}, a paper identifier or a subject name. To search another board, change the board in the header.`}
            action={
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setKind("all");
                  inputRef.current?.focus();
                }}
                className="btn btn--outline btn--sm"
              >
                Reset search &amp; filters
              </button>
            }
          />
        ) : (
          results.map((item, idx) => {
            const highlighted = idx === clampedIndex;
            return (
              <button
                key={item.id}
                id={`search-opt-${item.id}`}
                type="button"
                role="option"
                aria-selected={highlighted}
                // Keyboard users move through results from the input (aria-activedescendant).
                tabIndex={-1}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => handleSelectItem(item)}
                className="gx__opt gs__opt"
              >
                <KindIcon kind={item.kind} />
                <span className="min-w-0 flex-1">
                  <span className="gs__opt-title">
                    <span className="gx__opt-title">{item.title}</span>
                    {item.syllabusCode ? <span className="tag pc-tabular">{item.syllabusCode}</span> : null}
                  </span>
                  <span className="gx__opt-sub">{item.subtitle}</span>
                </span>
                <ArrowRight className="gs__opt-go" width={16} height={16} strokeWidth={2} aria-hidden="true" />
              </button>
            );
          })
        )}
      </div>

      {/* Footer status & QA state controls */}
      <div className="gs__foot">
        <div className="gs__foot-l">
          <span className="gs__keys">↑↓ Navigate · Enter Open · Esc Close</span>
          {query.trim() ? (
            <Link
              href={routes.search(query, { type: kind, board: boardSlug })}
              onClick={onClose}
              className="link-arrow gs__all"
            >
              <span>See all results</span>
              <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
            </Link>
          ) : (
            <span className="gs__note">Sample data</span>
          )}
        </div>
        {process.env.PC_FIXTURES === "1" ? (
          <div className="dir__qa gs__qa">
            <span>Preview states:</span>
            <button
              type="button"
              onClick={triggerLoadingPreview}
            >
              Loading
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() =>
                setSimulatedState((s) => (s === "error" ? "ready" : "error"))
              }
            >
              {simulatedState === "error" ? "Restore" : "Error"}
            </button>
          </div>
        ) : null}
      </div>
    </>
  );
}

/**
 * Render exactly once (in PublicHeader). Open it from elsewhere with useSearch().openSearch();
 * the ⌘K / Ctrl+K shortcut lives in SearchProvider.
 */
export function GlobalSearchModal({
  open,
  onOpenChange,
  initialQuery = "",
}: GlobalSearchModalProps) {
  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Search PapaCambridge"
      description="Search the chosen exam board's subjects, syllabus codes, paper IDs, resources and courses (synthetic prototype fixtures)."
      hideHeader
      placement="center"
      className="gs"
    >
      {open ? (
        <GlobalSearchContent
          key={initialQuery}
          initialQuery={initialQuery}
          onClose={() => onOpenChange(false)}
        />
      ) : null}
    </ModalDialog>
  );
}
