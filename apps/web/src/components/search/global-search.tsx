"use client";

import { useBoard } from "@/context/board-provider";
import type { SearchItemKind, SearchableItem } from "@/data/synthetic-catalog";
import { SHOW_PROTOTYPE_QA_CONTROLS } from "@/lib/prototype-qa";
import {
  Badge,
  EmptyState,
  ErrorState,
  ModalDialog,
  Skeleton,
  cn,
  useRadioGroup,
} from "@papacambridge/ui";
import {
  ArrowRight,
  BookOpen,
  FileText,
  GraduationCap,
  Layers,
  Library,
  Search,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { runSyntheticSearch } from "./search-engine";

type SearchFilterKind = SearchItemKind | "all";

const FILTER_KINDS: ReadonlyArray<{ id: SearchFilterKind; label: string }> = [
  { id: "all", label: "All" },
  { id: "paper", label: "Papers" },
  { id: "subject", label: "Subjects" },
  { id: "course", label: "Courses" },
  { id: "resource", label: "Resources" },
  { id: "board", label: "Boards" },
];

const FILTER_KIND_IDS = FILTER_KINDS.map((item) => item.id);

const QUICK_EXAMPLES = [
  "0610",
  "0580/42/M/J/26",
  "9709",
  "Edexcel 4BI1",
  "Crash Course",
  "AQA Biology",
] as const;

function KindIcon({ kind }: { kind: SearchItemKind }) {
  const cls = "h-[18px] w-[18px] shrink-0 text-muted";
  switch (kind) {
    case "paper":
      return <FileText className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case "subject":
      return <BookOpen className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case "course":
      return <GraduationCap className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case "resource":
      return <Library className={cls} strokeWidth={1.75} aria-hidden="true" />;
    default:
      return <Layers className={cls} strokeWidth={1.75} aria-hidden="true" />;
  }
}

export interface GlobalSearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialQuery?: string;
}

function GlobalSearchContent({
  initialQuery,
  onClose,
}: {
  initialQuery: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const { board, boardSlug, setBoardSlug } = useBoard();

  const [query, setQuery] = useState(initialQuery);
  const [kind, setKind] = useState<SearchFilterKind>("all");
  const [boardOnly, setBoardOnly] = useState(false);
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
        activeBoard: boardSlug,
        filterBoardOnly: boardOnly,
        kind,
        limit: 12,
      }),
    [query, boardSlug, boardOnly, kind],
  );

  const clampedIndex = results.length === 0 ? -1 : Math.min(activeIndex, results.length - 1);

  const handleSelectItem = useCallback(
    (item: SearchableItem) => {
      setBoardSlug(item.boardSlug);
      onClose();
      router.push(item.href);
    },
    [onClose, router, setBoardSlug],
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
      <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
        <Search className="h-[18px] w-[18px] shrink-0 text-muted" strokeWidth={1.8} aria-hidden="true" />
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
          aria-label="Search boards, subjects, syllabus codes, paper IDs, resources and courses"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
            if (simulatedState === "error") setSimulatedState("ready");
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search subject, code (0610, 4BI1), paper ID (0580/42/M/J/26), or course..."
          className="h-9 flex-1 min-w-0 bg-transparent text-[15px] text-text placeholder:text-muted focus:outline-none [&::-webkit-search-cancel-button]:hidden"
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
            className="inline-flex h-8 items-center gap-1 rounded-[var(--radius-sm)] px-2 text-[12px] font-medium text-muted hover:bg-hover hover:text-text cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear</span>
          </button>
        ) : null}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close search"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border border-border text-muted hover:bg-hover hover:text-text cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-sidebar px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1" role="radiogroup" aria-label="Filter search category">
          {FILTER_KINDS.map((item) => {
            const active = kind === item.id;
            return (
              <button
                key={item.id}
                type="button"
                {...kindRadioProps(item.id)}
                onClick={() => selectKind(item.id)}
                className={cn(
                  "h-7 rounded-[var(--radius-pill)] px-2.5 text-[12px] font-medium cursor-pointer transition-colors",
                  active
                    ? "bg-accent text-accent-ink"
                    : "text-text-secondary hover:bg-hover",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <label className="inline-flex items-center gap-1.5 text-[12px] text-text-secondary cursor-pointer select-none">
          <input
            type="checkbox"
            checked={boardOnly}
            onChange={(e) => {
              setBoardOnly(e.target.checked);
              setActiveIndex(0);
            }}
            className="h-3.5 w-3.5 accent-[var(--accent)]"
          />
          <span>Only {board.code}</span>
        </label>
      </div>

      {/* Quick Example Queries when empty */}
      {!query && simulatedState === "ready" ? (
        <div className="border-b border-border px-4 py-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted mb-2">
            Try synthetic search patterns
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => {
                  setQuery(example);
                  setActiveIndex(0);
                  inputRef.current?.focus();
                }}
                className="rounded-[var(--radius-sm)] border border-border bg-raised px-2.5 py-1 text-[12px] font-medium text-text-secondary hover:bg-hover hover:text-text cursor-pointer transition-colors"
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
        className="max-h-[46vh] overflow-y-auto divide-y divide-border-subtle"
      >
        {simulatedState === "loading" ? (
          <div className="space-y-3 p-4" role="status" aria-live="polite" aria-label="Searching fixtures">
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
            title={`No matches for "${query}"`}
            description="Try a syllabus code like 0610 or 4BI1, a paper identifier like 0580/42/M/J/26, or clear the active board filter."
            action={
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setKind("all");
                  setBoardOnly(false);
                  inputRef.current?.focus();
                }}
                className="h-9 rounded-[var(--radius-sm)] border border-border px-3 text-[13px] font-medium text-text hover:bg-hover cursor-pointer"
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
                className={cn(
                  "w-full flex items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer transition-colors",
                  highlighted ? "bg-hover" : "bg-surface hover:bg-hover",
                )}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="mt-0.5">
                    <KindIcon kind={item.kind} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-semibold text-text truncate">
                        {item.title}
                      </span>
                      {item.syllabusCode ? (
                        <span className="pc-tabular rounded-[4px] border border-border bg-raised px-1.5 py-0.5 text-[11px] font-medium text-text-secondary">
                          {item.syllabusCode}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-[12px] text-muted truncate">{item.subtitle}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Badge tone={item.kind === "course" ? "secondary" : "neutral"}>
                    {item.boardCode}
                  </Badge>
                  <ArrowRight
                    className={cn(
                      "h-4 w-4 transition-opacity",
                      highlighted ? "text-accent-text opacity-100" : "text-muted opacity-40",
                    )}
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Footer status & QA state controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-sidebar px-4 py-2 text-[12px] text-muted">
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline">↑↓ Navigate · Enter Open · Esc Close</span>
          <span className="sm:hidden">Synthetic search preview</span>
        </div>
        {SHOW_PROTOTYPE_QA_CONTROLS ? (
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-muted">Preview states:</span>
            <button
              type="button"
              onClick={triggerLoadingPreview}
              className="underline underline-offset-2 hover:text-text cursor-pointer"
            >
              Loading
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() =>
                setSimulatedState((s) => (s === "error" ? "ready" : "error"))
              }
              className="underline underline-offset-2 hover:text-text cursor-pointer"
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
      description="Search synthetic prototype fixtures by board, qualification, subject, syllabus code, paper ID, resource or course."
      hideHeader
      placement="center"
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
