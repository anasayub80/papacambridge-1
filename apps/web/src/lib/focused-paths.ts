/** Paths that use the focused shell instead of the site header and footer. */
export const FOCUSED_PATHS = ["/checkout", "/sign-in", "/sign-up", "/forgot-password", "/reset-password", "/verify-email"];

export function isFocusedPath(pathname: string | null): boolean {
  const path = pathname ?? "";
  return FOCUSED_PATHS.some((base) => path === base || path.startsWith(`${base}/`));
}
