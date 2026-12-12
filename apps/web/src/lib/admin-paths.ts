/**
 * The admin prototype (Phase 1C.1) lives under /admin with its own application shell. This file is
 * the only admin-related module public or learner code may import: a path check for the site
 * chrome. Everything else is in `components/admin` and `data/admin`, which only `app/admin` loads.
 *
 * The prototype is in development builds and tests. A production build leaves it out and every
 * /admin route returns 404, unless it is built with `PC_ADMIN_PROTOTYPE=1` for local QA
 * (next.config `env` inlines the value at build time). Code that loads admin modules must repeat
 * the literal expression below at the import site, so the build can drop the import (Turbopack does
 * not fold a constant imported from another module; see `prototype-qa.ts`).
 */
export const ADMIN_ROOT = "/admin";

export const ADMIN_PROTOTYPE_BUILT = process.env.NODE_ENV !== "production" || process.env.PC_ADMIN_PROTOTYPE === "1";

/** An /admin page, when this build has the admin prototype (otherwise /admin is an ordinary 404). */
export function isAdminPath(pathname: string | null): boolean {
  if (!ADMIN_PROTOTYPE_BUILT) return false;
  const path = pathname ?? "";
  return path === ADMIN_ROOT || path.startsWith(`${ADMIN_ROOT}/`);
}
