import { sectionMarks } from "./model";
import { packForProduct } from "./store";

/*
 * What a paper pack product holds, worked out from the imported papers, for its product page in
 * local review mode (real-content integration, Batch G). Counts and labels only: never a question,
 * an answer or an image. Null outside review mode, so a normal or public build shows nothing from it.
 */

export interface PackPaperFacts {
  readonly id: string;
  /** "Guess Paper 1" */
  readonly label: string;
  /** The paper number in the file name ("1"): the source does not state a 0580 component. */
  readonly paper: string;
  readonly pages: number;
  readonly sections: readonly { readonly title: string; readonly questions: number; readonly marks: number }[];
  readonly markSchemes: boolean;
}

export interface PackFacts {
  readonly productSlug: string;
  readonly title: string;
  readonly papers: readonly PackPaperFacts[];
  /** Nobody has reviewed the imported content yet. */
  readonly reviewed: false;
  /** The source may reproduce exam-board material whose rights are not confirmed. */
  readonly rightsToConfirm: boolean;
  /** The pack's review overview. */
  readonly reviewHref: string;
}

export function packFactsFor(productSlug: string): PackFacts | null {
  const found = packForProduct(productSlug);
  if (!found) return null;
  const { bundle, pack } = found;
  return {
    productSlug,
    title: pack.title,
    papers: pack.papers.map((paper) => ({
      id: paper.id,
      label: paper.label,
      paper: paper.paper,
      pages: paper.pages,
      sections: paper.sections.map((section) => ({ title: section.title, questions: section.questions.length, marks: sectionMarks(section) })),
      markSchemes: paper.sections.every((section) => section.questions.every((q) => q.markScheme.length > 0)),
    })),
    reviewed: false,
    rightsToConfirm: pack.papers.some((paper) => paper.editorial.thirdParty !== null),
    reviewHref: `/review/${bundle.subjectKey}`,
  };
}
