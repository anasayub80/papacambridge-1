/** The account screens (sign in, sign up, recovery, verification): the account shell, `app/(auth)/`. */
export const AUTH_PATHS = ["/sign-in", "/sign-up", "/forgot-password", "/reset-password", "/verify-email"];

/** Paths that use their own focused shell instead of the site header and footer: checkout and the account screens. */
export const FOCUSED_PATHS = ["/checkout", ...AUTH_PATHS];

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

export function isFocusedPath(pathname: string | null): boolean {
  const path = pathname ?? "";
  return FOCUSED_PATHS.some((base) => under(path, base));
}

/** An account screen: its shell renders the page's own `<main>` (and its footer outside it). */
export function isAuthPath(pathname: string | null): boolean {
  const path = pathname ?? "";
  return AUTH_PATHS.some((base) => under(path, base));
}
