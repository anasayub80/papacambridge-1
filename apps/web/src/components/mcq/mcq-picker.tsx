"use client";

import { FilterSelect } from "@/components/papers/filter-select";
import { useBoard, useRecentQualification } from "@/context/board-provider";
import type { FacetOption } from "@/data/past-papers";
import type { McqPaperMeta } from "@/data/mcq/model";
import { useHydrated } from "@/lib/tab-store";
import { X } from "lucide-react";
import { useMemo, useState } from "react";
import { PaperRow } from "./paper-row";

type FilterKey = "board" | "qualification" | "subject" | "year" | "session" | "paper" | "variant" | "tier";
type Filters = Partial<Record<FilterKey, string>>;

const ORDER: readonly FilterKey[] = ["board", "qualification", "subject", "year", "session", "paper", "variant", "tier"];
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
 * Quick picker (Phase 1B.3): narrows the prepared papers by board, qualification, subject, year,
 * series, paper, variant and tier. Each list offers only values that still have papers, and a
 * filter with a single value is stated rather than offered. The student's stored board and
 * qualification are the starting point when they have prepared papers; otherwise the page says so.
 */
export function McqPicker({ papers, from }: { papers: readonly McqPaperMeta[]; from?: string | null }) {
  const hydrated = useHydrated();
  const { boardSlug, board } = useBoard();
  const recentQualification = useRecentQualification(boardSlug);
  const boardHasPapers = papers.some((p) => p.board === boardSlug);
  const [chosen, setChosen] = useState<Filters | null>(null);
  const [showAll, setShowAll] = useState(false);

  // Before the student picks anything, start from their stored board and qualification.
  const filters: Filters = useMemo(() => {
    if (chosen) return chosen;
    if (!hydrated || !boardHasPapers) return {};
    const qualification = recentQualification && papers.some((p) => p.board === boardSlug && p.qualification === recentQualification) ? recentQualification : undefined;
    return { board: boardSlug, qualification };
  }, [chosen, hydrated, boardHasPapers, recentQualification, papers, boardSlug]);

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
  const fixed = facets.filter((facet) => facet.options.length === 1 && (facet.key === "board" || facet.key === "qualification"));
  const active = Object.values(filters).filter(Boolean).length;
  const visible = showAll ? results : results.slice(0, SHOWN);

  return (
    <section className="pg__block mq-pick" aria-labelledby="mq-pick-heading">
      <h2 id="mq-pick-heading" className="pg-h2">
        Choose a paper
      </h2>
      {hydrated && !boardHasPapers ? (
        <p className="mq-pick__note">
          No multiple-choice papers are prepared for {board.code} yet. These are the sample papers that are.
        </p>
      ) : null}
      {fixed.length ? (
        <p className="mq-pick__fixed">{fixed.map((facet) => facet.options[0]!.label).join(" · ")} sample papers</p>
      ) : null}
      <div className="mq-pick__filters" role="group" aria-label="Filter papers">
        {facets
          .filter((facet) => facet.options.length > 1 || (filters[facet.key] && facet.options.length === 1 && facet.key !== "board" && facet.key !== "qualification"))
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
