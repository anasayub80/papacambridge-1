export interface PdfHeading {
  readonly kind: "question" | "markScheme";
  readonly number: number;
  readonly page: number;
  /** Points from the top of the page. */
  readonly y: number;
}
export interface PdfPage {
  readonly page: number;
  readonly width: number;
  readonly height: number;
  readonly textChars: number;
  readonly images: number;
  readonly text: string;
  /** Text above the page's first heading, and how far down its first line is (points). */
  readonly lead: string;
  readonly leadTop: number | null;
  /** Every text item with its baseline, in points from the top. */
  readonly items: readonly { y: number; str: string }[];
}
export interface PdfSpan {
  readonly from: { page: number; y: number };
  readonly to: { page: number; y: number } | null;
  readonly duplicate?: true;
}
export interface PdfSection {
  readonly index: number;
  readonly title: string | null;
  readonly startPage: number;
  readonly questions: readonly { number: number; question: PdfSpan | null; markScheme: PdfSpan | null }[];
}
export function inspectPdf(buffer: Buffer): Promise<{
  pageCount: number;
  info: { producer: string | null; creator: string | null; author: string | null; title: string | null };
  textChars: number;
  imageCount: number;
  pages: PdfPage[];
  headings: PdfHeading[];
}>;
export function questionIndex(headings: readonly PdfHeading[], pages?: readonly Pick<PdfPage, "page" | "lead">[]): PdfSection[];
