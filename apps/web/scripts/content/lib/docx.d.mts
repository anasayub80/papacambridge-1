import type { XmlElement } from "./xml.mjs";
import type { Zip } from "./zip.mjs";

export interface Docx {
  readonly zip: Zip;
  readonly rels: ReadonlyMap<string, { type: string; target: string }>;
  readonly external: readonly { id: string | null; type: string; target: string; part?: string }[];
  readonly document: XmlElement;
  readonly core: { creator: string | null; lastModifiedBy: string | null; created: string | null; modified: string | null };
  readonly media: readonly { name: string; bytes: number }[];
  readonly oleObjects: readonly string[];
}
export type DocxRun =
  | { t: "text"; text: string; b: boolean; i: boolean }
  | { t: "math"; node: XmlElement; display?: boolean }
  | { t: "image"; rid: string; target: string | null }
  | { t: "tab" }
  | { t: "break" }
  | { t: "rule" }
  | { t: "shape" };
export interface DocxParagraph {
  readonly style: string | null;
  readonly list: { numId: string | null; level: number } | null;
  readonly runs: readonly DocxRun[];
}
export function openDocx(buffer: Buffer): Docx;
export function docxStats(doc: Docx): { paragraphs: number; equations: number; tables: number; images: number; vmlShapes: number; words: number };
export function readParagraphs(doc: Docx): DocxParagraph[];
