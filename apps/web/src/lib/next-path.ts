import { STUDENT_PLANS } from "@/data/pricing";
import { AUTH_PATHS } from "./focused-paths";
import { isSitePath } from "./tab-store";

/* ---------- Return to the original destination ---------- */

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

/**
 * Plain words for where "Continue" goes, for the auth pages' return notice. Matched by whole path
 * segment, so `/prototype/…` is never read as `/pro` (QA-39). `/pro` now opens the Student Plans.
 */
export function nextLabel(next: string): string {
  const path = next.split(/[?#]/)[0] ?? "";
  const under = (prefix: string) => path === prefix || path.startsWith(`${prefix}/`);
  if (under("/checkout")) return "checkout";
  if (under("/cart")) return "your cart";
  if (under("/wishlist")) return "your wishlist";
  if (under("/courses") || under("/prototype/course-player")) return "the course";
  if (under("/products")) return "the product";
  if (under("/pricing") || under("/pro")) return STUDENT_PLANS;
  if (under("/boards")) return "your study page";
  if (under("/learn")) return "your learner area";
  return "the page you were on";
}
