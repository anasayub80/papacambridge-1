import { NextResponse, type NextRequest } from "next/server";

/*
 * A malformed address (1D.7 PQA-012). Next.js 16 answers a path whose percent-encoding can't be decoded,
 * such as `/parent/children/%E0%A4%A/progress`, with a plain-text 500 before any page runs. Under
 * /parent this sends such an address to a path that is never a page, so the build's own 404 handling
 * answers it: the portal's "There is no page here" where the portal is built, an ordinary 404 where it
 * isn't. Every other address passes through untouched. Scoped to /parent on purpose: the public site has
 * the same Next.js behaviour, and widening the matcher is a separate decision (report §18).
 *
 * Self-contained (Next.js runs the proxy apart from the app): it reads no parent, learner or admin module.
 */

/** Where an undecodable /parent address is sent. No route of the portal has this segment. */
export const MALFORMED_PARENT_PATH = "/parent/malformed-address";

export function isMalformedPath(pathname: string): boolean {
  try {
    decodeURIComponent(pathname);
    return false;
  } catch {
    return true;
  }
}

export function proxy(request: NextRequest) {
  if (!isMalformedPath(request.nextUrl.pathname)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = MALFORMED_PARENT_PATH;
  url.search = "";
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/parent", "/parent/:path*"],
};
