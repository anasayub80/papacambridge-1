/**
 * Remembers the filtered listing a student opened a paper from, in memory only (no storage), so
 * the reader's Back control can return to it with the same filters and scroll position. A fresh
 * page load forgets it, and Back then links to the plain listing.
 */
let lastListing: string | null = null;

export function rememberListing(href: string) {
  lastListing = href;
}

/** The remembered listing, if it belongs to `listingPath`. */
export function rememberedListing(listingPath: string): string | null {
  if (!lastListing) return null;
  try {
    const url = new URL(lastListing, "http://local");
    return url.pathname === listingPath ? `${url.pathname}${url.search}` : null;
  } catch {
    return null;
  }
}

export function forgetListing() {
  lastListing = null;
}
