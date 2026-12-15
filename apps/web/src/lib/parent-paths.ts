/**
 * The Parent / Guardian Portal prototype (Phase 1D.2) lives under /parent with its own shell. This
 * file is the only parent-related module public, learner or admin code may import: a path check for
 * the site chrome. Everything else is in `components/parent` and `data/parent`, which only
 * `app/parent` loads.
 *
 * The prototype is in development builds and tests. A production build leaves it out and every
 * /parent route returns 404, unless it is built with `PC_PARENT_PROTOTYPE=1` for local QA
 * (next.config `env` inlines the value at build time). Code that loads parent modules must repeat
 * the literal expression below at the import site, so the build can drop the import (Turbopack does
 * not fold a constant imported from another module; see `prototype-qa.ts`).
 */
export const PARENT_ROOT = "/parent";

export const PARENT_PROTOTYPE_BUILT = process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1";

/** A /parent page, when this build has the guardian prototype (otherwise /parent is an ordinary 404). */
export function isParentPath(pathname: string | null): boolean {
  if (!PARENT_PROTOTYPE_BUILT) return false;
  const path = pathname ?? "";
  return path === PARENT_ROOT || path.startsWith(`${PARENT_ROOT}/`);
}
