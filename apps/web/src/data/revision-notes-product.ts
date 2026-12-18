/*
 * The notes product's one name (owner brief "Product Naming, Selection Logic & UI Refinements", 18 Dec
 * 2026): Revision Notes, focused revision notes for the current syllabus, covering the whole subject
 * (data/whole-subject-products.ts). It was called Premium Notes/Books, with "coursebooks" in its
 * description; it sells no books. Those names live only here: saved cart lines and wishlist entries that
 * use them are read as today's, and search still finds the product by them.
 *
 * Its id, `notes-and-books`, stays: it is the product type, the `/products?type=` value, every product
 * URL's ending and every stored key, so no address or saved item changes.
 *
 * Not the topic notes (Phase 1B.4): the free written notes at `/boards/…/{subject}/revision-notes/{topic}`,
 * the subject page's "Revision notes" tile and Pro's "Written revision notes" are a separate feature. The
 * standalone Revision Notes section removed on 14 Dec 2026 stays removed (test/revision-notes-removal.test.tsx).
 */

/** The product type, catalogue category and URL ending: unchanged by the rename. */
export const REVISION_NOTES_ID = "notes-and-books";

export const REVISION_NOTES_TITLE = "Revision Notes";

/** Earlier names of the same product, longest first: never shown; a search that uses one still finds it. */
export const REVISION_NOTES_FORMER_NAMES: readonly string[] = ["Premium Notes/Books", "Premium Notes"];

const FORMER_NAME = new RegExp(REVISION_NOTES_FORMER_NAMES.map((name) => name.replace(/[/]/g, "\\/")).join("|"), "g");

/** A product title or category saved under an earlier name, as today's ("Biology Premium Notes/Books" → "Biology Revision Notes"). */
export function currentNotesName(text: string): string {
  return text.replace(FORMER_NAME, REVISION_NOTES_TITLE);
}

/** A saved cart line or wishlist entry from before the rename, with today's names; anything else unchanged. */
export function withCurrentNotesName<T extends { readonly title: string; readonly category: string }>(item: T): T {
  const title = currentNotesName(item.title);
  const category = currentNotesName(item.category);
  return title === item.title && category === item.category ? item : { ...item, title, category };
}

/** The earlier names' own words, also read as today's in a shop search ("premium notes" → revision notes). */
const FORMER_WORDS: Readonly<Record<string, string>> = { premium: "revision", books: "notes" };

/** What one lower-case search word may match: the word itself and, for an earlier word of the name, today's. */
export const notesSearchWordForms = (word: string): readonly string[] => (FORMER_WORDS[word] ? [word, FORMER_WORDS[word]] : [word]);
