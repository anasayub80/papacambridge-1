import type { DocxParagraph } from "./docx.mjs";
import type { Inline, MathNode } from "../../../src/data/mcq/model";

export type ImportedBlock =
  | { t: "p"; c: Inline[] }
  | { t: "math"; c: MathNode[]; speak: string }
  | { t: "ul"; items: Inline[][] }
  | { t: "image"; rid: string; target: string | null };

export function isHeading(p: DocxParagraph): boolean;
export function headingText(p: DocxParagraph): string;
export function paragraphBlocks(p: DocxParagraph, warnings: string[]): ImportedBlock[];
export function blocksOf(paragraphs: readonly DocxParagraph[], warnings: string[]): ImportedBlock[];
export function slug(text: string): string;
export function sectionsByHeading(paragraphs: readonly DocxParagraph[]): { heading: string | null; body: DocxParagraph[] }[];
export function parseNote(
  paragraphs: readonly DocxParagraph[],
  options: { artefacts?: readonly string[]; image: (target: string | null, caption: Inline[] | null) => unknown },
): { note: Record<string, unknown>; warnings: string[]; dropped: string[] };
export function parseSolved(paragraphs: readonly DocxParagraph[]): {
  header: string[];
  parts: {
    label: string;
    marks: number | null;
    source: string | null;
    answer: ImportedBlock[];
    guidelines: { title: Inline[]; marks: number | null; points: Inline[][] }[];
    mistakes: Inline[][];
  }[];
  warnings: string[];
};
