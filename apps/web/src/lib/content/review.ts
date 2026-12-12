/*
 * Local content review mode (real-content integration). Imported study content (the owner's notes,
 * solved answers and paper packs) is shown only when a developer runs the app locally with
 *
 *   PC_CONTENT_REVIEW=1 pnpm dev
 *
 * and the private content folder is present. A production build never shows it, whatever its
 * environment says: `next build` sets NODE_ENV to "production", so this is false there and the
 * import-reading code is never reached.
 *
 * This is not access control. Hiding content in a page is not security: real access needs the
 * server to check the student's identity and entitlement before it sends a byte (BLUEPRINT).
 * Review mode only keeps unreviewed content out of every normal and public build.
 */
export function contentReviewEnabled(): boolean {
  return process.env.NODE_ENV !== "production" && process.env.PC_CONTENT_REVIEW === "1";
}
