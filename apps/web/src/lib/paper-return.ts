/**
 * Remembers the filtered listing a student opened a paper from, in memory only (no storage), so
 * the reader's Back control can return to it with the same filters and scroll position. A fresh
 * page load forgets it, and Back then links to the plain listing.
 */
let lastListing: string | null = null;

export function rememberListing(href: string) {
  lastListing = href;
}

/**
 * The remembered listing, if it belongs to `listingPath` or sits under `alsoUnder` (the subject's
 * topical papers, whose topic pages open papers too).
 */
export function rememberedListing(listingPath: string, alsoUnder?: string): string | null {
  if (!lastListing) return null;
  try {
    const url = new URL(lastListing, "http://local");
    const path = url.pathname;
    const under = alsoUnder !== undefined && (path === alsoUnder || path.startsWith(`${alsoUnder}/`));
    return path === listingPath || under ? `${path}${url.search}` : null;
  } catch {
    return null;
  }
}

export function forgetListing() {
  lastListing = null;
}
