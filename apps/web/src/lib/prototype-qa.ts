/**
 * Reviewer-only controls (simulated loading/error states, sample items) render in `next dev` and
 * tests, never in a production build. Guard them at the call site with the literal expression
 * `process.env.NODE_ENV !== "production"`: Next.js inlines NODE_ENV at build time and the minifier
 * then drops the branch. Turbopack does not fold a constant imported from another module, so an
 * imported flag left the dev-only markup in production chunks (found in Phase 1A.6, fixed in
 * 1A.7). This export remains for code outside JSX that only needs the value; the build test
 * checks that no dev-only label reaches the production bundle.
 */
export const SHOW_PROTOTYPE_QA_CONTROLS = process.env.NODE_ENV !== "production";
