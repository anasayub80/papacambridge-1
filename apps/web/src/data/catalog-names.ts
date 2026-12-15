import { COMPILED_PAST_PAPERS_ID, COMPILED_PAST_PAPERS_TITLE } from "./compiled-past-papers";
import type { SectionId } from "./resource-catalog";

/**
 * The catalogue's six sections, in its order, with the names the catalogue shows
 * (`data/resource-catalog.ts`). Kept apart so the footer, on every page, doesn't load the whole
 * catalogue; a test keeps the two equal (Batch 4B, owner decision D6).
 */
export const CATALOG_SECTION_NAMES: readonly { readonly id: SectionId; readonly title: string }[] = [
  { id: COMPILED_PAST_PAPERS_ID, title: COMPILED_PAST_PAPERS_TITLE },
  { id: "solved-papers", title: "Solved Past Papers" },
  { id: "topical-papers", title: "Topical Past Papers" },
  { id: "predicted-papers", title: "Predicted Papers" },
  { id: "practice-papers", title: "Practice & Mock Papers" },
  { id: "notes-and-books", title: "Premium Notes & Books" },
];
