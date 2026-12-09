/*
 * Ordering shared by My Library and Home's "From your library" (kept apart from the library model so
 * Home doesn't load it).
 */

/**
 * The student's board and qualification first (their current study context), then the rest, so
 * purchases from other boards are never hidden, only listed after. Stable within each group.
 */
export function boardFirst<T extends { readonly subjectKey: string | null }>(entries: readonly T[], board: string | null, qualification: string | null): T[] {
  if (!board) return [...entries];
  const rank = (entry: T) => {
    const [b, q] = entry.subjectKey?.split("/") ?? [];
    return b === board ? (q === qualification ? 0 : 1) : 2;
  };
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => rank(a.entry) - rank(b.entry) || a.index - b.index)
    .map(({ entry }) => entry);
}
