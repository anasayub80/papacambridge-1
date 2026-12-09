import { isSitePath } from "./tab-store";

/* ---------- Return to the original destination ---------- */

const AUTH_PATHS = ["/sign-in", "/sign-up", "/forgot-password", "/reset-password", "/verify-email"];

/**
 * `?next=` for the auth pages: a path on this site only, never another origin, and never an auth
 * page itself (no loops). Anything else falls back to null (the caller picks a default).
 */
export function safeNextPath(value: string | null | undefined): string | null {
  if (!isSitePath(value)) return null;
  const path = value.split(/[?#]/)[0] ?? "";
  if (AUTH_PATHS.some((auth) => path === auth || path.startsWith(`${auth}/`))) return null;
  return value;
}

/** Appends `?next=` to an auth page link when there is somewhere to return to. */
export function withNext(path: string, next: string | null | undefined): string {
  const safe = safeNextPath(next);
  return safe && safe !== "/" ? `${path}?next=${encodeURIComponent(safe)}` : path;
}

/** Plain words for where "Continue" goes, for the auth pages' return notice. */
export function nextLabel(next: string): string {
  if (next.startsWith("/checkout")) return "checkout";
  if (next.startsWith("/cart")) return "your cart";
  if (next.startsWith("/wishlist")) return "your wishlist";
  if (next.startsWith("/courses")) return "the course";
  if (next.startsWith("/products")) return "the study pack";
  if (next.startsWith("/pro")) return "PapaCambridge Pro";
  if (next.startsWith("/boards")) return "your study page";
  if (next.startsWith("/learn")) return "your learner area";
  return "the page you were on";
}
