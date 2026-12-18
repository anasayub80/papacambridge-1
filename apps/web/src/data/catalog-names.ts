import { COMPILED_PAST_PAPERS_ID, COMPILED_PAST_PAPERS_TITLE } from "./compiled-past-papers";
import { REVISION_NOTES_ID, REVISION_NOTES_TITLE } from "./revision-notes-product";
import type { SectionId } from "./resource-catalog";
import { TOPICAL_SOLVED_ID, TOPICAL_SOLVED_TITLE, YEARLY_SOLVED_ID, YEARLY_SOLVED_TITLE } from "./solved-past-papers";

/**
 * The catalogue's seven sections, in its order, with the names the catalogue shows
 * (`data/resource-catalog.ts`). Kept apart so the footer, on every page, doesn't load the whole
 * catalogue; a test keeps the two equal (Batch 4B, owner decision D6).
 */
export const CATALOG_SECTION_NAMES: readonly { readonly id: SectionId; readonly title: string }[] = [
  { id: COMPILED_PAST_PAPERS_ID, title: COMPILED_PAST_PAPERS_TITLE },
  { id: YEARLY_SOLVED_ID, title: YEARLY_SOLVED_TITLE },
  { id: TOPICAL_SOLVED_ID, title: TOPICAL_SOLVED_TITLE },
  { id: "topical-papers", title: "Topical Past Papers" },
  { id: "predicted-papers", title: "Predicted Papers" },
  { id: "practice-papers", title: "Practice/Mock Papers" },
  { id: REVISION_NOTES_ID, title: REVISION_NOTES_TITLE },
];
