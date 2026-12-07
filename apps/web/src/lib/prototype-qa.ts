/**
 * Reviewer-only controls (simulated loading/error states, sample cart items) render in
 * `next dev` and tests, never in a production build. Next.js inlines NODE_ENV at build
 * time, so the guarded markup is removed from production bundles.
 */
export const SHOW_PROTOTYPE_QA_CONTROLS = process.env.NODE_ENV !== "production";
