import type { BoardSlug } from "@/data/boards";

/*
 * Typed model for actual Yearly Solved Past Papers loaded from the `subjects/` JSON files.
 * Pure types and deterministic helpers: safe to import from both server and client components.
 * Filesystem reading lives strictly in `store.ts` (server-only).
 */

export const SOLVED_PAPER_SCHEMA_VERSION = "1.0";

export type SolvedPaperStatus = "ready" | "review_needed" | string;
export type SolvedPartStatus = "verified" | "blocked" | string;

export interface SolvedPaperMeta {
  readonly board: string;
  readonly qualification: string;
  readonly subject: string;
  readonly syllabus_code: string;
  readonly syllabus_version?: string;
  readonly year: number;
  readonly session: string;
  readonly component: string;
  readonly variant_or_tier?: string;
  readonly language?: string;
  readonly scope?: string;
  readonly total_marks: number;
}

export interface SolvedPaperSource {
  readonly id: string;
  readonly role: string;
  readonly title: string;
  readonly url?: string;
  readonly publisher?: string;
  readonly identity_verified?: boolean;
}

export interface SolvedPaperEvidence {
  readonly source_id: string;
  readonly locator: string;
}

export interface SolvedPaperVisual {
  readonly id: string;
  readonly question_ids: readonly string[];
  readonly required?: boolean;
  readonly caption: string;
  readonly alt_text: string;
  readonly render_status?: string;
  readonly asset_path: string;
  /** Resolved same-site URL served by `/solved-papers/assets/...` when the asset file exists. */
  readonly assetUrl: string | null;
  readonly evidence?: readonly SolvedPaperEvidence[];
}

export interface SolvedPaperGap {
  readonly description: string;
  readonly affected_question_ids: readonly string[];
}

export interface SolvedQuestionCrop {
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly page: number;
}

export interface SolvedPaperPart {
  readonly id: string;
  readonly label: string;
  /** Parsed main question number (e.g. `1` for `"1(b)(ii)"` or `"1"`). */
  readonly questionNumber: number;
  /** Parsed sub-part label (e.g. `"(b)(ii)"`, or `""` for a standalone numbered question). */
  readonly partLabel: string;
  readonly marks: number;
  readonly command?: string;
  readonly task_summary: string;
  readonly status: SolvedPartStatus;
  readonly answer_markdown: string;
  readonly marking_note?: string;
  readonly evidence?: readonly SolvedPaperEvidence[];
  readonly visual_ids: readonly string[];
  /** Shared sub-part intro crops from PDF (e.g. `1(b)` stem + Figure 1.1/1.2 before `1(b)(i)`). */
  readonly introCrops?: readonly SolvedQuestionCrop[];
  /** Exact cropped question block(s) from the paper PDF (Option A). */
  readonly questionCrops?: readonly SolvedQuestionCrop[];
}

/** One numbered question on the paper, grouping its sub-parts in original JSON order. */
export interface SolvedPaperQuestionGroup {
  readonly id: string;
  readonly number: number;
  /** True when the question has a single unlettered part (e.g. MCQ "1", "2", ...). */
  readonly single: boolean;
  /** Shared question-level intro crops from PDF (e.g. case study or shared data before `1(a)`). */
  readonly introCrops?: readonly SolvedQuestionCrop[];
  readonly parts: readonly SolvedPaperPart[];
}

/** Lightweight metadata for listings, product pages and navigation (never holds full answers). */
export interface SolvedPaperSummary {
  readonly id: string;
  readonly boardSlug: BoardSlug;
  readonly boardCode: string;
  readonly qualificationSlug: string;
  readonly qualificationName: string;
  readonly subjectSlug: string;
  readonly subjectName: string;
  readonly syllabusCode: string;
  readonly productSlug: string;
  /** Matches past-paper listing slugs (e.g. `2026-mj-22`). */
  readonly paperSlug: string;
  readonly year: number;
  readonly session: string;
  readonly sessionSlug: string;
  readonly component: string;
  readonly variant: string | null;
  readonly title: string;
  readonly scope: string;
  readonly totalMarks: number;
  readonly questionCount: number;
  readonly partCount: number;
  readonly visualCount: number;
  readonly status: SolvedPaperStatus;
  readonly gapCount: number;
  readonly href: string;
}

export interface SolvedPaperSubjectGroup {
  readonly boardSlug: BoardSlug;
  readonly boardCode: string;
  readonly qualificationSlug: string;
  readonly qualificationName: string;
  readonly subjectSlug: string;
  readonly subjectName: string;
  readonly syllabusCode: string;
  readonly productSlug: string;
  readonly listHref: string;
  readonly productHref: string;
  readonly papers: readonly SolvedPaperSummary[];
}

export interface SolvedPaperDocument {
  readonly schemaVersion: string;
  readonly status: SolvedPaperStatus;
  readonly summary: SolvedPaperSummary;
  readonly meta: SolvedPaperMeta;
  readonly sources: readonly SolvedPaperSource[];
  readonly parts: readonly SolvedPaperPart[];
  readonly questions: readonly SolvedPaperQuestionGroup[];
  readonly visuals: Readonly<Record<string, SolvedPaperVisual>>;
  readonly gaps: readonly SolvedPaperGap[];
  /** Front-matter reference pages cropped from PDF (Data & Formulae, Case Studies, Appendices). */
  readonly referencePages?: readonly SolvedQuestionCrop[];
}

/** Convert an exam session name from JSON ("May/June", "October/November", etc.) to a route slug. */
export function sessionToSlug(session: string): string {
  const s = session.trim().toLowerCase();
  if (/may|jun/.test(s)) return "mj";
  if (/oct|nov/.test(s)) return "on";
  if (/feb|mar/.test(s)) return "fm";
  if (/jan/.test(s)) return "jan";
  return s.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "series";
}

/** Clean display label for a session ("May/June" -> "May/June 2026"). */
export function solvedSeriesLabel(session: string, year: number): string {
  return `${session.trim()} ${year}`;
}

/**
 * Normalize a JSON `variant_or_tier` string for display without duplicating the "Variant" prefix:
 *   "2"         -> "Variant 2"
 *   "Variant 2" -> "Variant 2"
 *   "Extended"  -> "Extended"
 */
export function formatVariantLabel(variant: string | null | undefined): string | null {
  const trimmed = variant?.trim();
  if (!trimmed) return null;
  if (/^\d+[a-z]?$/i.test(trimmed)) return `Variant ${trimmed}`;
  return trimmed;
}

/**
 * Parse a question label from JSON into its leading question number and sub-part suffix:
 *   "1"         -> { questionNumber: 1, partLabel: "" }
 *   "1(a)"      -> { questionNumber: 1, partLabel: "(a)" }
 *   "2(b)(ii)"  -> { questionNumber: 2, partLabel: "(b)(ii)" }
 */
export function parseQuestionLabel(label: string, fallbackNumber: number): { questionNumber: number; partLabel: string } {
  const trimmed = label.trim();
  const match = trimmed.match(/^(\d+)(.*)$/);
  if (!match) return { questionNumber: fallbackNumber, partLabel: trimmed };
  return { questionNumber: Number(match[1]), partLabel: match[2]!.trim() };
}

/** Group flat JSON questions into numbered questions while strictly preserving original order. */
export function groupSolvedParts(parts: readonly SolvedPaperPart[]): SolvedPaperQuestionGroup[] {
  const groups: { number: number; parts: SolvedPaperPart[] }[] = [];
  for (const part of parts) {
    const last = groups[groups.length - 1];
    if (last && last.number === part.questionNumber) {
      last.parts.push(part);
    } else {
      groups.push({ number: part.questionNumber, parts: [part] });
    }
  }
  return groups.map((group) => ({
    id: `q${group.number}`,
    number: group.number,
    single: group.parts.length === 1 && group.parts[0]!.partLabel === "",
    parts: group.parts,
  }));
}
