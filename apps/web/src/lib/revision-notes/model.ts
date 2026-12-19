import type { BoardSlug } from "@/data/boards";

/*
 * Typed model for supplied Revision Notes & Cheat Sheets loaded from `<repoRoot>/subjects/notes/`.
 * Pure types and helpers safe for both server and client components.
 */

export type SuppliedNoteKind = "regular" | "cheat_sheet";

export interface SuppliedNoteQualification {
  readonly board: string;
  readonly level: string;
  readonly subject: string;
  readonly code: string;
  readonly syllabus_version?: string;
  readonly stage?: string;
  readonly papers?: readonly string[];
}

export interface SuppliedNoteTopicMeta {
  readonly number: string;
  readonly title: string;
  readonly refs?: readonly string[];
  readonly key_concepts?: readonly string[];
  readonly overview?: string;
  readonly builds_on?: readonly string[];
}

export type SuppliedNoteBlock =
  | { readonly type: "subheading"; readonly text: string; readonly ref?: string }
  | { readonly type: "text"; readonly md: string }
  | { readonly type: "definition"; readonly term: string; readonly md: string }
  | { readonly type: "equation"; readonly latex: string }
  | {
      readonly type: "figure";
      readonly id: string;
      readonly file: string;
      readonly caption?: string;
      readonly alt?: string;
      readonly width_mm?: number;
      readonly assetUrl?: string | null;
    }
  | { readonly type: "chain"; readonly steps: readonly string[] }
  | {
      readonly type: "callout";
      readonly style: string;
      readonly title?: string;
      readonly md?: string;
      readonly items?: readonly string[];
      readonly steps?: readonly string[];
    }
  | {
      readonly type: "table";
      readonly header: readonly string[];
      readonly rows: readonly (readonly string[])[];
    }
  | { readonly type: "bullets"; readonly title?: string; readonly items: readonly string[] }
  | { readonly type: "numbered"; readonly title?: string; readonly items: readonly string[] }
  | {
      readonly type: "qa";
      readonly title?: string;
      readonly items: readonly { readonly q: string; readonly a: string }[];
    }
  | {
      readonly type: "keywords";
      readonly title?: string;
      readonly items: readonly { readonly term: string; readonly md: string }[];
    };

export interface SuppliedNoteSection {
  readonly id: string;
  readonly ref: string;
  readonly title: string;
  readonly objectives?: readonly string[];
  readonly blocks: readonly SuppliedNoteBlock[];
}

export interface SuppliedNoteDocument {
  readonly kind: SuppliedNoteKind;
  readonly status: string;
  readonly qualification: SuppliedNoteQualification;
  readonly topic: SuppliedNoteTopicMeta;
  readonly sections: readonly SuppliedNoteSection[];
}

export interface SuppliedNoteTopicSummary {
  readonly id: string;
  readonly boardSlug: BoardSlug;
  readonly boardCode: string;
  readonly qualificationSlug: string;
  readonly qualificationName: string;
  readonly subjectSlug: string;
  readonly subjectName: string;
  readonly syllabusCode: string;
  readonly productSlug: string;
  readonly stage: string;
  readonly papers: readonly string[];
  readonly syllabusVersion: string | null;
  readonly topicNumber: number;
  readonly topicSlug: string;
  readonly title: string;
  readonly refs: readonly string[];
  readonly sectionCount: number;
  readonly figureCount: number;
  readonly hasRegular: boolean;
  readonly hasCheatSheet: boolean;
  readonly href: string;
  readonly cheatSheetHref: string | null;
}

export interface SuppliedNoteSubjectGroup {
  readonly boardSlug: BoardSlug;
  readonly boardCode: string;
  readonly qualificationSlug: string;
  readonly qualificationName: string;
  readonly subjectSlug: string;
  readonly subjectName: string;
  readonly syllabusCode: string;
  readonly productSlug: string;
  readonly productHref: string;
  readonly topics: readonly SuppliedNoteTopicSummary[];
}

export interface SuppliedNoteTopicBundle {
  readonly summary: SuppliedNoteTopicSummary;
  readonly regular: SuppliedNoteDocument | null;
  readonly cheatSheet: SuppliedNoteDocument | null;
  readonly siblings: readonly SuppliedNoteTopicSummary[];
}
