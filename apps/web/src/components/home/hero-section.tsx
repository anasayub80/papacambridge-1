"use client";

import { useBoard } from "@/context/board-provider";
import { useSearch } from "@/context/search-provider";
import type { SearchableItem } from "@/data/synthetic-catalog";
import { Badge, buttonClasses, cn } from "@papacambridge/ui";
import { ArrowRight, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { runSyntheticSearch } from "../search/search-engine";
import { CONCEPT_ART, ConceptImage } from "./concept-art";

const QUICK_SEARCH_CHIPS = [
  { label: "0610 Biology", query: "0610" },
  { label: "0580/42/M/J/26", query: "0580/42/M/J/26" },
  { label: "Edexcel 4BI1", query: "Edexcel 4BI1" },
  { label: "Crash Courses", query: "Crash Course" },
] as const;

const SUGGESTIONS_ID = "hero-search-suggestions";
const SEARCH_ALL_OPTION_ID = "hero-opt-search-all";

export function HeroSection() {
  const router = useRouter();
  const { boardSlug, setBoardSlug } = useBoard();
  const [inlineQuery, setInlineQuery] = useState("");
  const [inlineFocused, setInlineFocused] = useState(false);
  // Escape hides the suggestions without leaving the field; typing or arrows bring them back.
  const [suggestionsDismissed, setSuggestionsDismissed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const { openSearch } = useSearch();

  const inlineResults = useMemo(() => {
    if (!inlineQuery.trim()) return [];
    return runSyntheticSearch({
      query: inlineQuery,
      activeBoard: boardSlug,
      limit: 5,
    });
  }, [inlineQuery, boardSlug]);

  const hasQuery = inlineQuery.trim().length > 0;
  const listOpen = inlineFocused && hasQuery && !suggestionsDismissed;
  // Options are the matches followed by one "search everything" option that opens the dialog.
  const optionCount = inlineResults.length + 1;
  const clampedIndex = Math.min(activeIndex, optionCount - 1);
  const optionId = (index: number) => {
    const item = inlineResults[index];
    return item ? `hero-opt-${item.id}` : SEARCH_ALL_OPTION_ID;
  };

  const updateQuery = (next: string) => {
    setInlineQuery(next);
    setActiveIndex(0);
    setSuggestionsDismissed(false);
  };

  const handleSelectInline = (item: SearchableItem) => {
    setBoardSlug(item.boardSlug);
    setInlineFocused(false);
    router.push(item.href);
  };

  const activateOption = (index: number) => {
    const item = inlineResults[index];
    if (item) {
      handleSelectInline(item);
    } else {
      openSearch(inlineQuery);
    }
  };

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!hasQuery) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      if (!listOpen) {
        setSuggestionsDismissed(false);
        setActiveIndex(step === 1 ? 0 : optionCount - 1);
        return;
      }
      setActiveIndex((clampedIndex + step + optionCount) % optionCount);
    } else if (event.key === "Escape" && listOpen) {
      // Keep the typed query; a second Escape falls through to the browser's clear.
      event.preventDefault();
      setSuggestionsDismissed(true);
    }
  };

  const optionMouseProps = (index: number) => ({
    // Keep focus in the input so the list stays open until the click lands.
    onMouseDown: (event: React.MouseEvent) => event.preventDefault(),
    onMouseEnter: () => setActiveIndex(index),
    onClick: () => activateOption(index),
  });

  // Phones stack the Search button under the field (concept 03); wider screens keep one bar.
  const fieldBorder = inlineFocused ? "border-border-strong" : "border-border";

  return (
    <section aria-labelledby="hero-heading" className="bg-bg">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 pt-10 pb-7 sm:pt-14 sm:pb-9 lg:grid lg:grid-cols-[minmax(0,1fr)_374px] lg:items-center lg:gap-12 lg:pt-12 lg:pb-12 xl:gap-16">
        {/* Centered on phones and tablets (concepts 02/03); text left of the artwork on desktop (concept 01) */}
        <div className="mx-auto max-w-[760px] text-center pc-reveal lg:mx-0 lg:max-w-none lg:text-left">
          {/* Two-line display headline: brand navy (dark: neutral ink) over brand red */}
          <h1
            id="hero-heading"
            className="text-[30px] min-[375px]:text-[34px] sm:text-[48px] lg:text-[46px] xl:text-[54px] font-bold tracking-[-0.035em] leading-[1.06]"
          >
            <span className="block text-display-ink">Your exams.</span>{" "}
            <span className="block text-accent">Your preparation.</span>
          </h1>

          <p className="mx-auto mt-4 max-w-[560px] text-balance lg:mx-0 text-[15px] sm:text-[17px] leading-[1.55] text-text-secondary">
            Past papers, resources and courses. All in one place.
          </p>

          {/* Search-first: inline suggestions anchor to the field, the shared dialog handles the rest */}
          <div className="mx-auto mt-7 max-w-[640px] text-left lg:mx-0">
            <div className="relative">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (listOpen) {
                    activateOption(clampedIndex);
                  } else {
                    openSearch(inlineQuery);
                  }
                }}
                className={cn(
                  "flex flex-col gap-2 sm:flex-row sm:items-center sm:rounded-[var(--radius-lg)] sm:border sm:bg-surface sm:p-1.5 sm:shadow-[var(--shadow-elevated)] transition-[border-color] duration-[var(--motion-fast)]",
                  // The input drops its own outline, so the bordered field carries the focus ring.
                  "sm:has-[input:focus-visible]:outline-2 sm:has-[input:focus-visible]:outline-offset-2 sm:has-[input:focus-visible]:outline-[var(--focus)]",
                  fieldBorder,
                )}
              >
                <div
                  className={cn(
                    "flex min-w-0 flex-1 items-center gap-2 rounded-[var(--radius-lg)] border bg-surface p-1 transition-[border-color] duration-[var(--motion-fast)] sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0",
                    "max-sm:has-[input:focus-visible]:outline-2 max-sm:has-[input:focus-visible]:outline-offset-2 max-sm:has-[input:focus-visible]:outline-[var(--focus)]",
                    fieldBorder,
                  )}
                >
                  <label htmlFor="hero-global-search" className="sr-only">
                    Search subjects, syllabus codes, past papers or courses
                  </label>
                  <Search
                    className="ml-3 h-[18px] w-[18px] shrink-0 text-muted"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                  <input
                    id="hero-global-search"
                    type="search"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={listOpen}
                    aria-controls={listOpen ? SUGGESTIONS_ID : undefined}
                    aria-activedescendant={listOpen ? optionId(clampedIndex) : undefined}
                    value={inlineQuery}
                    onFocus={() => {
                      setInlineFocused(true);
                      setSuggestionsDismissed(false);
                    }}
                    onBlur={() => {
                      window.setTimeout(() => setInlineFocused(false), 160);
                    }}
                    onChange={(e) => updateQuery(e.target.value)}
                    onKeyDown={handleInputKeyDown}
                    placeholder="Search subjects, papers or syllabus codes…"
                    className="h-11 min-w-0 flex-1 text-ellipsis bg-transparent text-[14px] sm:text-[15px] text-text placeholder:text-muted focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                  />
                  {inlineQuery ? (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => updateQuery("")}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-muted hover:bg-hover hover:text-text cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : (
                    <kbd
                      aria-hidden="true"
                      onClick={() => openSearch(inlineQuery)}
                      className="hidden sm:inline-flex items-center rounded-[5px] border border-border bg-raised px-1.5 py-0.5 text-[11px] font-medium text-muted cursor-pointer"
                    >
                      ⌘K
                    </kbd>
                  )}
                </div>
                <button
                  type="submit"
                  className={buttonClasses({
                    variant: "accent",
                    size: "lg",
                    className: "w-full shrink-0 sm:w-auto",
                  })}
                >
                  <span>Search</span>
                </button>
              </form>

              {/* Instant Search Results Dropdown */}
              {/* Keyboard users stay in the input: Up/Down move the active option
                  (aria-activedescendant), Enter opens it, Escape hides the list. */}
              {listOpen ? (
                <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface shadow-[var(--shadow-elevated)]">
                  {inlineResults.length > 0 ? (
                    <div
                      id={SUGGESTIONS_ID}
                      role="listbox"
                      aria-label="Quick search suggestions"
                      className="divide-y divide-border-subtle"
                    >
                      {inlineResults.map((item, idx) => (
                        <button
                          key={item.id}
                          id={optionId(idx)}
                          type="button"
                          role="option"
                          aria-selected={idx === clampedIndex}
                          tabIndex={-1}
                          {...optionMouseProps(idx)}
                          className={cn(
                            "flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left cursor-pointer transition-colors",
                            idx === clampedIndex ? "bg-hover" : "hover:bg-hover",
                          )}
                        >
                          <div className="min-w-0">
                            <p className="text-[14px] font-medium text-text truncate">
                              {item.title}
                            </p>
                            <p className="text-[12px] text-muted truncate">{item.subtitle}</p>
                          </div>
                          <Badge tone="neutral">{item.boardCode}</Badge>
                        </button>
                      ))}
                      <button
                        id={SEARCH_ALL_OPTION_ID}
                        type="button"
                        role="option"
                        aria-selected={clampedIndex === inlineResults.length}
                        tabIndex={-1}
                        {...optionMouseProps(inlineResults.length)}
                        className={cn(
                          "flex w-full items-center justify-between px-4 py-2 text-[12px] font-medium cursor-pointer",
                          clampedIndex === inlineResults.length
                            ? "bg-hover text-text"
                            : "bg-sidebar text-text-secondary hover:text-text",
                        )}
                      >
                        <span>View all results for &ldquo;{inlineQuery}&rdquo;</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <div className="px-4 py-3.5 text-[13px] text-muted flex items-center justify-between gap-3">
                      <span>No matches for &ldquo;{inlineQuery}&rdquo;.</span>
                      <div id={SUGGESTIONS_ID} role="listbox" aria-label="Quick search suggestions">
                        <button
                          id={SEARCH_ALL_OPTION_ID}
                          type="button"
                          role="option"
                          aria-selected={true}
                          tabIndex={-1}
                          {...optionMouseProps(0)}
                          className="font-medium text-accent-text underline underline-offset-2 cursor-pointer"
                        >
                          Browse filters
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            {/* Quick Query Chips */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 text-[12px] lg:justify-start">
              <span className="text-muted mr-0.5">Popular:</span>
              {QUICK_SEARCH_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => {
                    updateQuery(chip.query);
                    openSearch(chip.query);
                  }}
                  className="rounded-[var(--radius-pill)] border border-border bg-raised px-2.5 py-0.5 font-medium text-text-secondary hover:border-border-strong hover:text-text cursor-pointer transition-colors"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Concept art (prototype only), at native 374px. Its near-white background blends into the
            light page and reads as a plate in dark. Hidden below 1024px, where lazy loading skips
            the download. The pack's student photo is not used (owner decision). */}
        <div aria-hidden="true" className="hidden lg:block pc-reveal">
          <ConceptImage
            asset={CONCEPT_ART.heroBooks}
            fetchPriority="high"
            className="pc-concept-art h-auto w-full rounded-[var(--radius-lg)]"
          />
        </div>
      </div>
    </section>
  );
}
