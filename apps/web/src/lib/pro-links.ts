/*
 * Safe return paths for "Back to your paper" links. The /pro page these once served is retired
 * (Batch 4B, owner decision D1): it redirects to the Student Plans (lib/pro-redirect.ts).
 * Kept apart from `data/pro.ts` so the cart, which every page loads, stays small.
 */

/* ---------- Returning to study ---------- */

/**
 * A `from` path for "Back to your paper", only if it is one of this site's study pages: never
 * another origin, a protocol-relative URL or anything outside the known study routes.
 */
export function safeReturnPath(value: string | null | undefined): string | null {
  if (!value || value.length > 600) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  if (!/^\/(boards|courses|products|learn|cart|mcq|prototype\/course-player|prototype\/pro-access)(\/|\?|$)/.test(value)) return null;
  if (/^\/learn\/welcome(\/|\?|$)/.test(value)) return null;
  try {
    const url = new URL(value, "https://papacambridge.invalid");
    return url.origin === "https://papacambridge.invalid" ? `${url.pathname}${url.search}` : null;
  } catch {
    return null;
  }
}

export function returnLabel(path: string): string {
  if (/\/past-papers\/[^/?]+/.test(path)) return "Back to your paper";
  if (path.startsWith("/prototype/course-player/") || path.startsWith("/courses/")) return "Back to your course";
  if (path.startsWith("/products")) return "Back to products";
  if (path === "/cart" || path.startsWith("/cart?")) return "Back to your cart";
  if (path.startsWith("/prototype/pro-access")) return "Back to access states";
  if (path === "/learn" || path.startsWith("/learn?")) return "Back to your dashboard";
  if (/^\/learn\/subjects\/[^/]+\/[^/]+\/[^/]+\/topics\//.test(path)) return "Back to your topic";
  if (/^\/learn\/subjects\/[^/]+\/[^/]+\/[^/]+\/flashcards(\?|$)/.test(path) || /^\/learn\/flashcards(\?|$)/.test(path)) return "Back to your flashcards";
  if (path.startsWith("/learn/")) return "Back to your learner area";
  if (/^\/mcq\/[^/]+\/[^/]+\/[^/]+\/(solve|results)(\/|\?|$)/.test(path)) return "Back to your questions";
  if (path.startsWith("/mcq")) return "Back to multiple-choice practice";
  return "Back to where you were";
}
