"use client";

import { BoardPrompt, BoardView } from "@/components/board/board-prompt";
import { FilterSelect } from "@/components/papers/filter-select";
import { useBoard, useRecentQualification } from "@/context/board-provider";
import type { ExamBoardCandidate } from "@/data/boards";
import type { FacetOption } from "@/data/past-papers";
import type { McqPaperMeta } from "@/data/mcq/model";
import { useHydrated } from "@/lib/tab-store";
import { X } from "lucide-react";
import { useMemo, useState } from "react";
import { PaperRow } from "./paper-row";

type FilterKey = "board" | "qualification" | "subject" | "year" | "session" | "paper" | "variant" | "tier";
type Filters = Partial<Record<FilterKey, string>>;

// No board filter: the picker lists the header's board only (owner brief, 14 Dec 2026).
const ORDER: readonly FilterKey[] = ["qualification", "subject", "year", "session", "paper", "variant", "tier"];
const SHOWN = 6;

function valueOf(meta: McqPaperMeta, key: FilterKey): string {
  switch (key) {
    case "board":
      return meta.board;
    case "qualification":
      return meta.qualification;
    case "subject":
      return meta.subjectKey;
    case "year":
      return String(meta.year);
    case "session":
      return meta.sessionId;
    case "paper":
      return meta.paper;
    case "variant":
      return meta.variant === null ? "" : String(meta.variant);
    case "tier":
      return meta.tier ?? "";
  }
}

function labelOf(meta: McqPaperMeta, key: FilterKey): string {
  switch (key) {
    case "board":
      return meta.boardCode;
    case "qualification":
      return meta.qualificationName;
    case "subject":
      return `${meta.subjectName} ${meta.code}`.trim();
    case "year":
      return String(meta.year);
    case "session":
      return meta.sessionLabel;
    case "paper":
      return `${meta.componentTerm} ${meta.paper}`;
    case "variant":
      return `${meta.variantTerm ?? "Variant"} ${meta.variant}`;
    case "tier":
      return meta.tier ?? "";
  }
}

const LABELS: Record<FilterKey, [label: string, all: string]> = {
  board: ["Exam board", "All boards"],
  qualification: ["Qualification", "All qualifications"],
  subject: ["Subject", "All subjects"],
  year: ["Year", "All years"],
  session: ["Series", "All series"],
  paper: ["Paper", "All papers"],
  variant: ["Variant", "All variants"],
  tier: ["Tier", "All tiers"],
};

const matches = (meta: McqPaperMeta, filters: Filters, upTo: number) =>
  ORDER.slice(0, upTo).every((key) => !filters[key] || valueOf(meta, key) === filters[key]);

/**
 * Quick picker (Phase 1B.3): narrows the chosen board's prepared papers by qualification, subject,
 * year, series, paper, variant and tier. Each list offers only values that still have papers, and a
 * filter with a single value is stated rather than offered. Only the exam board chosen in the header
 * is listed (owner brief, 14 Dec 2026); until one is chosen the picker asks for it. The student's
 * recent qualification is the starting point when it has prepared papers.
 *
 * One `board-view` region in every state, as on the shop, courses and search: the remembered board is
 * read after hydration, so the region keeps one screen of height while it is read and the sections
 * below (subjects, "Your practice", the note) start below the first view and do not move when the
 * list arrives (QA-44, the QA-11 rule). A board chosen in its prompt with the keyboard moves focus to
 * the list's heading (QA-38).
 */
export function McqPicker({ papers, from }: { papers: readonly McqPaperMeta[]; from?: string | null }) {
  const { selectedBoard } = useBoard();
  return (
    <BoardView className="pg__block">
      {selectedBoard ? (
        <BoardMcqPicker key={selectedBoard.slug} board={selectedBoard} papers={papers.filter((p) => p.board === selectedBoard.slug)} from={from} />
      ) : (
        // While the board is read the prompt renders its own quiet placeholder.
        <BoardPrompt title="Choose your exam board" lede="Multiple-choice papers are listed for one exam board at a time." />
      )}
    </BoardView>
  );
}

function BoardMcqPicker({ board, papers, from }: { board: ExamBoardCandidate; papers: readonly McqPaperMeta[]; from?: string | null }) {
  const hydrated = useHydrated();
  const recentQualification = useRecentQualification(board.slug);
  const boardHasPapers = papers.length > 0;
  const [chosen, setChosen] = useState<Filters | null>(null);
  const [showAll, setShowAll] = useState(false);

  // Before the student picks anything, start from their recent qualification.
  const filters: Filters = useMemo(() => {
    if (chosen) return chosen;
    if (!hydrated || !boardHasPapers) return {};
    const qualification = recentQualification && papers.some((p) => p.qualification === recentQualification) ? recentQualification : undefined;
    return qualification ? { qualification } : {};
  }, [chosen, hydrated, boardHasPapers, recentQualification, papers]);

  const facets = useMemo(
    () =>
      ORDER.map((key, index) => {
        const seen = new Map<string, string>();
        for (const meta of papers) {
          const value = valueOf(meta, key);
          if (value && matches(meta, filters, index) && !seen.has(value)) seen.set(value, labelOf(meta, key));
        }
        const options: FacetOption<string>[] = [...seen.entries()].map(([value, label]) => ({ value, label }));
        if (key === "year") options.sort((a, b) => Number(b.value) - Number(a.value));
        return { key, options };
      }),
    [papers, filters],
  );

  const results = useMemo(() => papers.filter((meta) => matches(meta, filters, ORDER.length)), [papers, filters]);
  const set = (key: FilterKey, value: string | undefined) => {
    const index = ORDER.indexOf(key);
    // Changing a broader filter clears narrower choices that may no longer exist.
    const next: Filters = Object.fromEntries(ORDER.slice(0, index).map((k) => [k, filters[k]]).filter(([, v]) => v));
    if (value) next[key] = value;
    for (const k of ORDER.slice(index + 1)) {
      const kept = filters[k];
      if (kept && papers.some((meta) => matches(meta, next, ORDER.indexOf(k)) && valueOf(meta, k) === kept)) next[k] = kept;
    }
    setChosen(next);
    setShowAll(false);
  };
  const fixed = facets.filter((facet) => facet.options.length === 1 && facet.key === "qualification");
  const active = Object.values(filters).filter(Boolean).length;
  const visible = showAll ? results : results.slice(0, SHOWN);

  return (
    <section className="pg__block mq-pick" aria-labelledby="mq-pick-heading">
      <h2 id="mq-pick-heading" className="pg-h2">
        Choose a paper
      </h2>
      {!boardHasPapers ? (
        <p className="mq-pick__note">
          No multiple-choice papers are prepared for {board.code} yet. Change the exam board from the board button in the header.
        </p>
      ) : null}
      {boardHasPapers ? (
        <p className="mq-pick__fixed">{[board.code, ...fixed.map((facet) => facet.options[0]!.label)].join(" · ")} sample papers</p>
      ) : null}
      <div className="mq-pick__filters" role="group" aria-label="Filter papers">
        {facets
          .filter((facet) => facet.options.length > 1 || (filters[facet.key] && facet.options.length === 1 && facet.key !== "qualification"))
          .map((facet) => (
            <FilterSelect
              key={facet.key}
              label={LABELS[facet.key][0]}
              allLabel={LABELS[facet.key][1]}
              value={filters[facet.key]}
              options={facet.options}
              onChange={(value) => set(facet.key, value)}
            />
          ))}
        {active ? (
          <button type="button" className="mq-pick__clear" onClick={() => setChosen({})}>
            <X width={16} height={16} strokeWidth={2} aria-hidden="true" />
            Clear
          </button>
        ) : null}
      </div>
      <p className="mq-pick__count" role="status">
        {results.length === 1 ? "1 paper" : `${results.length} papers`}
      </p>
      {results.length ? (
        <ul className="mq-rows">
          {visible.map((meta) => (
            <PaperRow key={meta.id} meta={meta} from={from} />
          ))}
        </ul>
      ) : null}
      {results.length > SHOWN && !showAll ? (
        <button type="button" className="btn btn--md btn--neutral mq-pick__more" onClick={() => setShowAll(true)}>
          Show all {results.length} papers
        </button>
      ) : null}
    </section>
  );
}
